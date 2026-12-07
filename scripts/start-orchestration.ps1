$ErrorActionPreference = 'Stop'
docker compose --profile orchestration up -d airflow
docker compose logs --tail 80 airflow
