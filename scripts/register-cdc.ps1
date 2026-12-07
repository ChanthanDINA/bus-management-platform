# Wires up change-data-capture: PostgreSQL -> Debezium -> Kafka -> cdc-consumer -> ClickHouse.
# Idempotent: safe to re-run. Requires the data profile to be running:
#   docker compose --profile data up -d --build
$ErrorActionPreference = 'Continue'   # docker writes progress to stderr; rely on exit codes
Set-Location (Split-Path $PSScriptRoot -Parent)

$schemas = 'booking', 'fleet', 'operations', 'finance', 'maintenance', 'network'
$connectUrl = 'http://localhost:8083'
$connectorName = 'bmp-postgres-source'

if (-not (Test-Path .env)) { throw '.env not found. Run .\scripts\start-core.ps1 first.' }
$envValues = @{}
Get-Content .env | Where-Object { $_ -match '^\s*([^#=]+)=(.*)$' } | ForEach-Object { $envValues[$Matches[1].Trim()] = $Matches[2].Trim() }

# Dedicated CDC login, generated once and stored in .env.
if (-not $envValues['CDC_PASSWORD']) {
  $chars = [char[]]'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789'
  $bytes = New-Object byte[] 32
  [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
  $envValues['CDC_USER'] = 'bmp_cdc'
  $envValues['CDC_PASSWORD'] = -join ($bytes | ForEach-Object { $chars[$_ % $chars.Length] })
  Add-Content .env "`nCDC_USER=$($envValues['CDC_USER'])`nCDC_PASSWORD=$($envValues['CDC_PASSWORD'])"
  Write-Host 'Added CDC_USER / CDC_PASSWORD to .env.' -ForegroundColor Green
}
$cdcUser = if ($envValues['CDC_USER']) { $envValues['CDC_USER'] } else { 'bmp_cdc' }
$dbName = if ($envValues['POSTGRES_DB']) { $envValues['POSTGRES_DB'] } else { 'bus_management_db' }
$schemaList = $schemas -join ', '

# 1. Replication role with read-only access, plus a publication covering the CDC schemas.
$grants = ($schemas | ForEach-Object {
  "GRANT USAGE ON SCHEMA $_ TO $cdcUser; GRANT SELECT ON ALL TABLES IN SCHEMA $_ TO $cdcUser; ALTER DEFAULT PRIVILEGES IN SCHEMA $_ GRANT SELECT ON TABLES TO $cdcUser;"
}) -join "`n"
$sql = @"
SELECT format('CREATE ROLE %I LOGIN REPLICATION PASSWORD %L', :'cdc_user', :'cdc_password')
WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = :'cdc_user') \gexec
SELECT format('ALTER ROLE %I WITH LOGIN REPLICATION PASSWORD %L', :'cdc_user', :'cdc_password') \gexec
GRANT CONNECT ON DATABASE $dbName TO $cdcUser;
$grants
SELECT CASE WHEN EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'bmp_publication')
  THEN 'ALTER PUBLICATION bmp_publication SET TABLES IN SCHEMA $schemaList'
  ELSE 'CREATE PUBLICATION bmp_publication FOR TABLES IN SCHEMA $schemaList' END \gexec
"@
Write-Host 'Configuring PostgreSQL CDC role and publication...'
$sql | docker compose exec -T postgres sh -c "psql -v ON_ERROR_STOP=1 -q -U `"`$POSTGRES_USER`" -d `"`$POSTGRES_DB`" -v cdc_user='$cdcUser' -v cdc_password='$($envValues['CDC_PASSWORD'])'"
if ($LASTEXITCODE -ne 0) { throw 'PostgreSQL CDC setup failed.' }

# 2. Wait for Kafka Connect, then create or update the connector (PUT is idempotent).
Write-Host 'Waiting for Debezium Connect...'
$ready = $false
for ($i = 0; $i -lt 30 -and -not $ready; $i++) {
  try { Invoke-RestMethod "$connectUrl/connectors" -TimeoutSec 5 | Out-Null; $ready = $true } catch { Start-Sleep 3 }
}
if (-not $ready) { throw "Debezium Connect is not reachable at $connectUrl. Is the data profile running?" }

$config = (Get-Content .\data-engineering\kafka\connect-connector.json -Raw | ConvertFrom-Json).config
$config.'database.user' = $cdcUser
$config.'database.password' = $envValues['CDC_PASSWORD']
$config.'database.dbname' = $dbName
$config.'publication.autocreate.mode' = 'disabled'   # publication is created above by the owner
Invoke-RestMethod "$connectUrl/connectors/$connectorName/config" -Method Put -ContentType 'application/json' -Body ($config | ConvertTo-Json) | Out-Null

Start-Sleep 5
$status = Invoke-RestMethod "$connectUrl/connectors/$connectorName/status"
$tasks = ($status.tasks | ForEach-Object { $_.state }) -join ', '
Write-Host "Connector: $($status.connector.state); tasks: $tasks" -ForegroundColor $(if ($status.connector.state -eq 'RUNNING' -and $tasks -notmatch 'FAILED') { 'Green' } else { 'Red' })
if ($tasks -match 'FAILED') { $status.tasks | Where-Object state -eq 'FAILED' | ForEach-Object { $_.trace -split "`n" | Select-Object -First 5 } }
