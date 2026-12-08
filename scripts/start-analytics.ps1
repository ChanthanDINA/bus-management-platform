# Starts the analytics stack: ClickHouse + Airflow (ETL from PostgreSQL).
#   PostgreSQL (OLTP, all raw data) --Airflow ETL--> ClickHouse (analytics)
# Safe to re-run. Requires the core stack (.\scripts\start-core.ps1) to have been started once.
param([switch]$FullReload)  # -FullReload triggers an immediate full copy of every table.

$ErrorActionPreference = 'Continue'   # docker writes progress to stderr; rely on exit codes
Set-Location (Split-Path $PSScriptRoot -Parent)
. "$PSScriptRoot\lib\env.ps1"

Initialize-DotEnv          # adds ETL / Airflow secrets to an older .env
Assert-DotEnvComplete
$envValues = Read-DotEnv

# 1. PostgreSQL: recreated if its settings changed; then the idempotent ETL migration and roles.
#    (A fresh database volume gets both automatically on first start.)
docker compose up -d --wait postgres
if ($LASTEXITCODE -ne 0) { throw 'PostgreSQL did not start.' }
Write-Host 'Preparing PostgreSQL for the ETL (watermark columns, run log, bmp_etl and airflow roles)...'
Get-Content .\database\sql\005_analytics_etl.sql -Raw |
  docker compose exec -T postgres sh -c 'psql -v ON_ERROR_STOP=1 -q -U "$POSTGRES_USER" -d "$POSTGRES_DB"'
if ($LASTEXITCODE -ne 0) { throw 'ETL migration failed.' }
docker compose exec -T postgres sh /docker-entrypoint-initdb.d/007_etl_roles.sh
if ($LASTEXITCODE -ne 0) { throw 'Creating ETL roles failed.' }

# 2. ClickHouse + Airflow
Write-Host 'Starting ClickHouse and Airflow (first build takes a few minutes)...'
docker compose --profile analytics up -d --build --wait clickhouse airflow
if ($LASTEXITCODE -ne 0) {
  docker compose --profile analytics ps -a
  throw 'Analytics stack failed to start. Inspect: docker compose logs airflow clickhouse'
}

# 3. New DAGs run their latest interval as soon as Airflow parses them, so the first load is
#    automatic. -FullReload forces an immediate full copy (e.g. after restoring PostgreSQL).
if ($FullReload) {
  Write-Host 'Waiting for Airflow to load the DAGs...'
  for ($i = 0; $i -lt 30; $i++) {
    $dags = docker compose exec -T airflow airflow dags list -o plain 2>$null
    if ("$dags" -match 'bmp_clickhouse_full_reload') { break }
    Start-Sleep -Seconds 5
  }
  docker compose exec -T airflow airflow dags trigger bmp_clickhouse_full_reload | Out-Null
  if ($LASTEXITCODE -eq 0) { Write-Host 'Full reload triggered; follow it at http://localhost:8080' } else { Write-Warning 'Could not trigger the full reload.' }
}

Write-Host ''
Write-Host 'Analytics stack is running.' -ForegroundColor Green
Write-Host '  Airflow     http://localhost:8080   (user admin, password AIRFLOW_ADMIN_PASSWORD in .env)'
Write-Host '  ClickHouse  http://localhost:8123/play   (try: SELECT * FROM bmp_analytics.v_load_freshness)'
Write-Host '  Schedule    every 15 min incremental; 02:00 full reload (Cambodia time)'
