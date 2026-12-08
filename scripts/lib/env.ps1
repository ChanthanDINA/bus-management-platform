# Shared .env helpers for the start scripts. Dot-source:  . "$PSScriptRoot\lib\env.ps1"

function New-Secret([int]$Length = 32) {
  $chars = [char[]]'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789'
  $bytes = New-Object byte[] $Length
  [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
  -join ($bytes | ForEach-Object { $chars[$_ % $chars.Length] })
}

# Airflow encrypts stored secrets with a Fernet key: 32 random bytes, URL-safe base64.
function New-FernetKey {
  $bytes = New-Object byte[] 32
  [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
  [Convert]::ToBase64String($bytes).Replace('+', '-').Replace('/', '_')
}

# Placeholder in .env.example -> length of the generated secret.
$script:SecretPlaceholders = [ordered]@{
  'CHANGE_TO_A_LONG_RANDOM_PASSWORD'                 = 32
  'CHANGE_TO_A_RANDOM_SECRET_AT_LEAST_32_CHARACTERS' = 48
  'CHANGE_TO_ANOTHER_STRONG_PASSWORD'                = 24
  'CHANGE_TO_A_STRONG_ADMIN_PASSWORD_12_PLUS'        = 16
  'CHANGE_TO_AN_ETL_PASSWORD'                        = 32
  'CHANGE_TO_AN_AIRFLOW_DB_PASSWORD'                 = 32
  'CHANGE_TO_AN_AIRFLOW_ADMIN_PASSWORD'              = 16
  'CHANGE_TO_AN_AIRFLOW_SECRET_KEY'                  = 48
}

function Read-DotEnv([string]$Path = '.env') {
  $values = [ordered]@{}
  Get-Content $Path | Where-Object { $_ -match '^\s*([^#=]+)=(.*)$' } | ForEach-Object { $values[$Matches[1].Trim()] = $Matches[2].Trim() }
  return $values
}

# Creates .env from .env.example with random secrets, or adds any keys introduced since
# the .env was created (existing values are never changed).
function Initialize-DotEnv {
  $template = Get-Content .env.example -Raw -ErrorAction Stop
  foreach ($p in $script:SecretPlaceholders.Keys) { $template = $template -replace $p, (New-Secret $script:SecretPlaceholders[$p]) }
  $template = $template -replace 'CHANGE_TO_A_FERNET_KEY', (New-FernetKey)
  if (-not (Test-Path .env)) {
    [System.IO.File]::WriteAllText((Join-Path $PWD '.env'), $template)
    Write-Host 'Created .env with randomly generated secrets (git-ignored).' -ForegroundColor Green
    return
  }
  $current = Read-DotEnv
  $added = @()
  foreach ($line in ($template -split "`r?`n")) {
    if ($line -match '^\s*([^#=]+)=(.*)$' -and -not $current.Contains($Matches[1].Trim())) {
      Add-Content .env $line
      $added += $Matches[1].Trim()
    }
  }
  if ($added) { Write-Host "Added new settings to .env: $($added -join ', ')" -ForegroundColor Green }
}

function Assert-DotEnvComplete {
  if ((Read-DotEnv).Values -match '^CHANGE_TO_') { throw '.env still contains CHANGE_TO_ placeholders. Replace them, or delete .env to regenerate.' }
}
