# Starts the core platform (PostgreSQL + API + frontend) in Docker.
# First run: creates .env with random secrets and provisions the admin account.
param([switch]$Reset)  # -Reset wipes the database volume and re-runs schema + seed scripts.

# Native tools (docker) write progress to stderr; rely on exit codes, not error records.
$ErrorActionPreference = 'Continue'
Set-Location (Split-Path $PSScriptRoot -Parent)

. "$PSScriptRoot\lib\env.ps1"

if (-not (Get-Command docker -ErrorAction SilentlyContinue)) { throw 'Docker is not installed or not on PATH.' }
docker info *> $null
if ($LASTEXITCODE -ne 0) { throw 'Docker Desktop is not running. Start it and try again.' }

Initialize-DotEnv
Assert-DotEnvComplete
$envValues = Read-DotEnv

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
