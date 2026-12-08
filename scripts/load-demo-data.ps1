# Loads OPTIONAL demonstration data for all 10 modules into the running database.
# Development only. Safe to re-run: the data loads once; later runs do nothing.
# To start over with fresh demo data:  .\scripts\start-core.ps1 -Reset ; .\scripts\load-demo-data.ps1
$ErrorActionPreference = 'Continue'   # docker writes progress to stderr; rely on exit codes
Set-Location (Split-Path $PSScriptRoot -Parent)

foreach ($file in '.\database\sql\003_module_extensions.sql', '.\database\sql\004_passenger_portal.sql', '.\database\sql\005_analytics_etl.sql', '.\database\sql\demo\demo_data.sql') {
  Write-Host "Applying $file..."
  Get-Content $file -Raw | docker compose exec -T postgres sh -c 'psql -v ON_ERROR_STOP=1 -q -U "$POSTGRES_USER" -d "$POSTGRES_DB"'
  if ($LASTEXITCODE -ne 0) { throw "Failed while applying $file" }
}
Write-Host 'Done. Refresh the console to see the data.' -ForegroundColor Green
