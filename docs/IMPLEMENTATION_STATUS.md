# Implementation and verification status

| Component | Files included | Static check | Runtime/integration status |
|---|---|---|---|
| PostgreSQL/PostGIS | SQL schema, seeds, constraints, tests | SQL files authored | Must run against a fresh PostgreSQL 17 volume |
| FastAPI | backend/app, Dockerfile, tests | Python compile passed in Milestone 2 | API/database integration not certified |
| React frontend | frontend/src, Vite build config | Not built in this environment | Build and browser test required |
| Airflow ETL | `bmp_clickhouse_incremental` (15 min) and `bmp_clickhouse_full_reload` (daily) DAGs, `bmp_etl` package | DAGs import cleanly | Verified locally: 23 tables loaded and reconciled with PostgreSQL; incremental changes and delete handling tested |
| ClickHouse warehouse | Current-state tables, marts, `trip_daily` | Generated from the ETL spec | Verified: counts and money totals match PostgreSQL |
| BI | ClickHouse marts, KPI SQL | Views authored and queried | Build dashboards on `bmp_analytics` views |
| ML | training script + synthetic CSV | Script authored | Install deps and replace synthetic training data |

A successful file-generation step is not equivalent to a passing deployment. Follow the root README validation sequence and capture logs before promoting any component.
