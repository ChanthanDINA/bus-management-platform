# Implementation and verification status

| Component | Files included | Static check | Runtime/integration status |
|---|---|---|---|
| PostgreSQL/PostGIS | SQL schema, seeds, constraints, tests | SQL files authored | Must run against a fresh PostgreSQL 17 volume |
| FastAPI | backend/app, Dockerfile, tests | Python compile passed in Milestone 2 | API/database integration not certified |
| React frontend | frontend/src, Vite build config | Not built in this environment | Build and browser test required |
| Kafka/Debezium | Compose profile, connector template | Config authored | Requires CDC grants and connector registration |
| ClickHouse consumer | Python consumer, image | Not run against services | End-to-end delivery test required |
| Airflow | DAG and Python jobs | Config authored | Install provider deps and validate DAG execution |
| Warehouse | SQL schema and starter ETL | SQL authored | Separate DW DB and incremental strategy recommended |
| BI | KPI SQL and report design | Query examples authored | Build report in Power BI Desktop |
| ML | training script + synthetic CSV | Script authored | Install deps and replace synthetic training data |

A successful file-generation step is not equivalent to a passing deployment. Follow the root README validation sequence and capture logs before promoting any component.
