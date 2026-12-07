$ErrorActionPreference = "Stop"
Write-Host "Checking PostgreSQL health..."
docker compose exec -T postgres pg_isready -U $env:POSTGRES_USER -d $env:POSTGRES_DB
if ($LASTEXITCODE -ne 0) { throw "PostgreSQL is not ready." }

Write-Host "Running database validation..."
Get-Content ".\database\tests\test_database.sql" |
  docker compose exec -T postgres psql -v ON_ERROR_STOP=1 -U $env:POSTGRES_USER -d $env:POSTGRES_DB
if ($LASTEXITCODE -ne 0) { throw "Database validation failed." }

Write-Host "Running constraint smoke tests..."
Get-Content ".\database\tests\test_constraints.sql" |
  docker compose exec -T postgres psql -v ON_ERROR_STOP=1 -U $env:POSTGRES_USER -d $env:POSTGRES_DB
if ($LASTEXITCODE -ne 0) { throw "Constraint tests failed." }

Write-Host "All BMP Milestone 1 database checks passed." -ForegroundColor Green
