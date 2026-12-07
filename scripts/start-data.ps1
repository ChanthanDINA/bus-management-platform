$ErrorActionPreference = 'Stop'
docker compose --profile data up -d --build
docker compose ps
