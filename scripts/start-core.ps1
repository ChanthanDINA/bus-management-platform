# Starts the core platform (PostgreSQL + API + frontend) in Docker.
# First run: creates .env with random secrets and provisions the admin account.
param([switch]$Reset)  # -Reset wipes the database volume and re-runs schema + seed scripts.

# Native tools (docker) write progress to stderr; rely on exit codes, not error records.
$ErrorActionPreference = 'Continue'
Set-Location (Split-Path $PSScriptRoot -Parent)

function New-Secret([int]$Length = 32) {
  $chars = [char[]]'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789'
  $bytes = New-Object byte[] $Length
  [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
  -join ($bytes | ForEach-Object { $chars[$_ % $chars.Length] })
}

if (-not (Get-Command docker -ErrorAction SilentlyContinue)) { throw 'Docker is not installed or not on PATH.' }
docker info *> $null
if ($LASTEXITCODE -ne 0) { throw 'Docker Desktop is not running. Start it and try again.' }

if (-not (Test-Path .env)) {
  $content = (Get-Content .env.example -Raw -ErrorAction Stop) `
    -replace 'CHANGE_TO_A_LONG_RANDOM_PASSWORD', (New-Secret 32) `
    -replace 'CHANGE_TO_A_RANDOM_SECRET_AT_LEAST_32_CHARACTERS', (New-Secret 48) `
    -replace 'CHANGE_TO_ANOTHER_STRONG_PASSWORD', (New-Secret 24) `
    -replace 'CHANGE_TO_A_STRONG_ADMIN_PASSWORD_12_PLUS', (New-Secret 16) `
    -replace 'CHANGE_TO_A_CDC_PASSWORD', (New-Secret 32)
  [System.IO.File]::WriteAllText((Join-Path $PWD '.env'), $content)
  Write-Host 'Created .env with randomly generated secrets (git-ignored).' -ForegroundColor Green
}

$envValues = @{}
Get-Content .env | Where-Object { $_ -match '^\s*([^#=]+)=(.*)$' } | ForEach-Object { $envValues[$Matches[1].Trim()] = $Matches[2].Trim() }
if ($envValues.Values -match '^CHANGE_TO_') { throw '.env still contains CHANGE_TO_ placeholders. Replace them, or delete .env to regenerate.' }

docker compose config --quiet
if ($LASTEXITCODE -ne 0) { throw 'docker compose config failed; check .env.' }

if ($Reset) {
  Write-Host 'Resetting: removing containers and the database volume...' -ForegroundColor Yellow
  docker compose down -v
}

docker compose up -d --build --wait postgres api frontend
if ($LASTEXITCODE -ne 0) {
  docker compose ps -a
  Write-Host "`nStartup failed. Inspect logs with: docker compose logs admin-init api postgres" -ForegroundColor Red
  exit 1
}

docker compose ps
$frontendPort = if ($envValues['FRONTEND_PORT']) { $envValues['FRONTEND_PORT'] } else { '8088' }
$apiPort = if ($envValues['API_PORT']) { $envValues['API_PORT'] } else { '8000' }
$adminUser = if ($envValues['ADMIN_USERNAME']) { $envValues['ADMIN_USERNAME'] } else { 'bmpadmin' }
Write-Host ''
Write-Host 'BMP is running.' -ForegroundColor Green
Write-Host "  Console   http://localhost:$frontendPort"
Write-Host "  API docs  http://localhost:$apiPort/docs"
Write-Host "  Sign in   $adminUser  (password: ADMIN_PASSWORD in .env)"
Write-Host '  Stop      docker compose down'
