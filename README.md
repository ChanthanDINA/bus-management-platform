# Bus Management Platform (BMP) — Integrated Project

A local-development reference implementation for a Cambodian intercity bus operator. The repository combines the operational application with an extensible data platform. It is designed for Windows 11 + Docker Desktop + PowerShell and PostgreSQL 17.

## Seven milestones in one repository

| Milestone | Included components | Current implementation status |
|---|---|---|
| 1. Database foundation | PostgreSQL 17, PostGIS, 10 schemas, constraints, seed data, Alembic baseline | Implemented as initial DB foundation; validate against a fresh DB |
| 2. Backend | FastAPI, SQLAlchemy, JWT/Argon2, fleet/network/trip/booking endpoints | Foundation implemented; runtime/integration tests still required |
| 3. Frontend | React + TypeScript operations console, login, live list views | Starter UI integrated; create/edit forms and passenger/driver portals remain |
| 4. Data engineering | Kafka KRaft, Debezium Connect, CDC consumer, Airflow DAG | Local stack/config starter; connector registration and end-to-end CDC validation required |
| 5. Warehouse | PostgreSQL dimensional starter schema, ClickHouse raw CDC store | Starter models/tables and daily trip load script included |
| 6. Analytics | KPI SQL and Power BI report design | KPI starter queries and report specification; PBIX not included |
| 7. Data science | Route demand forecasting baseline | Reproducible starter model with synthetic sample data; replace with real history |

## Architecture

```text
Passenger / Operator / Admin browser
              │
       React + TypeScript
              │ HTTP / JWT
          FastAPI API
              │
    PostgreSQL 17 + PostGIS
      │              │
      │ logical CDC  │ batch ELT
      ▼              ▼
 Kafka → Debezium   Airflow
      │              │
      ▼              ▼
 ClickHouse raw   PostgreSQL DW
      │              │
      └──────┬───────┘
             ▼
       Power BI / BI
             │
       Python ML models
```

## Prerequisites

- Windows 11, Docker Desktop with Compose v2
- 64-bit CPU; 16 GB RAM minimum for core app, 32 GB+ recommended for all data services
- Python 3.11+ for scripts/tests; Node 20+ only for local frontend development
- Ports available: 5432, 8000, 8088, 9092, 8083, 8123, 9000, 8080 (optional profiles)

## 1. Start the core application (one command)

Requires Docker Desktop to be running. From the repository root:

```powershell
.\scripts\start-core.ps1
```

On first run the script creates `.env` from `.env.example` with randomly generated secrets
(PostgreSQL password, JWT key, pgAdmin password and the admin password). `.env` is git-ignored.
It then builds the images, starts PostgreSQL, the API and the frontend, and waits until every
service reports healthy. If `.env` still contains `CHANGE_TO_` placeholders, the script stops instead of starting.

Open:
- Console: http://localhost:8088 (sign in as `bmpadmin` with `ADMIN_PASSWORD` from `.env`)
- API Swagger: http://localhost:8000/docs
- API health: http://localhost:8000/health/ready

Startup order is enforced by health checks: `postgres` becomes healthy, then the one-shot
`admin-init` job provisions the administrator from `.env` and exits, then `api` becomes healthy,
then `frontend` starts. `admin-init` runs on every start, so changing `ADMIN_PASSWORD` in `.env`
and restarting resets the admin password.

Everyday commands:

```powershell
docker compose ps                    # status
docker compose logs -f api           # follow API logs
docker compose down                  # stop (data is kept)
.\scripts\start-core.ps1 -Reset      # wipe the database and re-run schema + seed scripts
```

The database init scripts run only when the PostgreSQL data volume is first created, which is why
schema changes need `-Reset` (equivalent to `docker compose down -v`; this deletes all local data).

The equivalent without the script, once `.env` exists:
`docker compose up -d --build --wait postgres api frontend`.

## 2. Administrator account

Created automatically by the `admin-init` service (see above), using `ADMIN_USERNAME`,
`ADMIN_EMAIL`, `ADMIN_FULL_NAME` and `ADMIN_PASSWORD` (12+ characters) from `.env`.
To re-provision manually: `docker compose run --rm admin-init`.

## Operational modules

The console is organised into 10 modules. Each has headline metrics and one tab per
sub-feature; every tab supports search, sorting, CSV export and a record detail panel.
Links are shareable, e.g. `http://localhost:8088/#/fleet/documents`.

| # | Module | Tabs |
|---|---|---|
| 1 | Fleet Management | Buses · Types & capacity · Fuel consumption · Insurance & registration · Vehicle assignment |
| 2 | Driver & Staff Management | Driver profiles · Driving licences · Driver assignment · Attendance · Performance |
| 3 | Route Management | Routes · Bus stops · Stations · Ticket pricing |
| 4 | Trip & Scheduling Management | Departure schedule · All trips · Delays & cancellations |
| 5 | Passenger & Booking Management | Bookings · Passengers · Seat availability · Cancellations · Passenger manifest |
| 6 | Maintenance Management | Work orders · Preventive schedule · Repair history · Spare parts · Maintenance costs · Inspections |
| 7 | Fuel & Expense Management | Fuel transactions · Fuel consumption · Driver expenses · Toll fees · Operational costs |
| 8 | GPS & Real-Time Tracking | Live positions · Trip progress & ETA · Geofencing · GPS history |
| 9 | Finance & Revenue Management | Ticket revenue · Payments · Refunds · Driver & staff costs · Profitability by route |
| 10 | Administration & Security | Users · Roles & permissions · Audit logs · Configuration · System monitoring |

API: `GET /api/v1/modules/kpis`, `GET /api/v1/modules/datasets` and
`GET /api/v1/modules/data/{dataset}` (read-only). Queries live in `backend/app/modules_sql.py`.
Finance datasets require the ADMIN or MANAGER role; administration datasets require ADMIN.
Thresholds such as document and licence warning days, speed limit and service interval are read
from the Configuration tab (`iam.system_settings`).

Schema additions for the modules (documents, attendance, incidents, spare parts, inspections,
geofences, settings) are in `database/sql/003_module_extensions.sql`. That file runs automatically
on a fresh database and is applied to an existing one by the demo loader below.

### Demo data (optional, development only)

```powershell
.\scripts\load-demo-data.ps1
```

Loads fictional data relative to the current time: about 94 trips (completed, in progress and
upcoming), 2,100 bookings with payments and refunds, fuel, expenses, maintenance, attendance,
GPS tracks and audit events. It loads once; to regenerate, run `.\scripts\start-core.ps1 -Reset`
and load again. The demo staff accounts it creates have random passwords and cannot sign in.

## Passenger booking site

End users book tickets at **http://localhost:8088/book/** (development: `http://localhost:5173/book.html`).
It is a second app in the same frontend project, with its own sign-in kept separate from the staff console.

| Feature | Where |
|---|---|
| Passenger profiles | Create account (name, mobile, optional email) and the Profile page; profile pre-fills the lead traveller |
| Ticket booking | Search by route, date and passengers, compare departures, hold seats, pay |
| Seat selection | Bus seat plan drawn from the coach's seats: 2+2 standard, 2+1 VIP and sleeper, back bench |
| Booking cancellation | Shows the refund before confirming; rules come from `booking.cancellation_cutoff_h` and `booking.refund_percent` |
| Passenger manifests | Each booking lists every traveller with seat and e-ticket; the console's manifest tab shows traveller names |

How a booking works: seats are held for `booking.hold_minutes` (10) using `booking.hold_seat`, so two
people cannot take the same seat. Unpaid holds expire and release the seats. Payment is a **demo step**:
it records the payment and issues tickets but collects no card or bank details and takes no money.
Replace `POST /api/v1/portal/bookings/{id}/pay` with a real payment provider before going live.

API: `/api/v1/portal/*` (public search and seat maps; registration; signed-in profile and bookings).
Passengers only ever see their own bookings. Staff data (`/modules`, `/trips`, `/fleet`, `/network`,
`/bookings`) now requires a staff role, and passenger accounts are signed out of the console.
Schema: `database/sql/004_passenger_portal.sql` (traveller name and phone per seat).

## 3. Start the Data Engineering stack

```powershell
docker compose --profile data up -d --build
```

Services:
- Kafka broker: `localhost:9092`
- Debezium Connect REST: `http://localhost:8083`
- ClickHouse HTTP: `http://localhost:8123`

Then register change-data-capture (safe to re-run):

```powershell
.\scripts\register-cdc.ps1
```

The script creates a dedicated `bmp_cdc` PostgreSQL login with replication plus read-only
access (password stored as `CDC_PASSWORD` in `.env`). It also creates the `bmp_publication`
publication for the `booking, fleet, operations, finance, maintenance, network` schemas, and
registers the Debezium connector from `data-engineering/kafka/connect-connector.json`.
Debezium snapshots existing rows, then streams every change to Kafka topics `bmp.<schema>.<table>`.
The `cdc-consumer` service writes them to ClickHouse `bmp_raw.cdc_events`.

Check the pipeline:

```powershell
Invoke-RestMethod http://localhost:8083/connectors/bmp-postgres-source/status
# Events per table and operation (r = snapshot, c/u/d = insert/update/delete):
Invoke-RestMethod http://localhost:8123/ -Method Post -Body "SELECT topic, operation, count() FROM bmp_raw.cdc_events GROUP BY 1, 2 ORDER BY 1 FORMAT PrettyCompact"
```

Debezium only snapshots tables that were configured at its first run. After adding schemas,
re-snapshot with `PUT /connectors/bmp-postgres-source/stop`, `DELETE .../offsets`, then `PUT .../resume`.

## 4. Start Airflow orchestration

```powershell
docker compose --profile orchestration up -d airflow
```

Open http://localhost:8080. Airflow standalone generates local development credentials in its container logs; retrieve them with:

```powershell
docker compose logs airflow
```

The `bmp_daily_warehouse_refresh` DAG is a starter; the included Airflow image installs the psycopg driver. The sample source and destination DSNs currently point to the operational database; for a real deployment create a separate warehouse database and dedicated least-privilege users.

## 5. Warehouse initialization and refresh

The dimensional starter SQL is `data-warehouse/postgresql/001_warehouse.sql`. On a brand-new PostgreSQL volume it is mounted as an initialization script. For an existing volume, apply manually:

```powershell
Get-Content .\data-warehouse\postgresql_warehouse.sql | docker compose exec -T postgres psql -v ON_ERROR_STOP=1 -U bmp_admin -d bus_management_db
```

Run the sample trip fact load from Airflow or locally after installing `psycopg[binary]`. The current ETL is intentionally a starter upsert for trip facts, not a complete SCD2 or booking/revenue pipeline.

## 6. Analytics

Use Power BI Desktop to connect to PostgreSQL and select schema `dw`. Start with `dw.vw_route_daily_performance` and `dw.vw_fleet_utilization`. KPI query examples and dashboard page requirements are in `analytics/`. The repository does not include a generated Power BI `.pbix` file. Metrics such as paid revenue, load factor and on-time performance need payment, passenger manifest and actual-arrival events to be implemented first.

## 7. Data Science baseline

```powershell
py -m venv .venv-ds
.\.venv-ds\Scripts\Activate.ps1
py -m pip install -r .\data-science
equirements.txt
py .\data-science\demand_forecast	rain_baseline.py
```

The sample data is synthetic. Do not interpret its score as a business forecast. Replace it with at least several months of quality-controlled route-level daily passenger history, evaluate by time-based backtesting, and monitor drift before any operational use.

## Validation

```powershell
# Core container health
docker compose ps
docker compose exec postgres pg_isready -U bmp_admin -d bus_management_db
Invoke-RestMethod http://localhost:8000/health/ready
# API docs
Start-Process http://localhost:8000/docs
# Frontend
Start-Process http://localhost:8088
```

Python syntax check:

```powershell
py -m compileall .ackendpp .ackend\scripts
```

## Repository map

```text
backend/                  FastAPI backend
frontend/                 React + TypeScript UI
database/                 PostgreSQL schema, seeds, Alembic, SQL tests
data-engineering/         Kafka, Debezium, CDC consumer, Airflow DAG/jobs
data-warehouse/           PostgreSQL dimensional model and ClickHouse raw store
analytics/                 KPI SQL and BI design
data-science/              Demand forecasting baseline
scripts/                   Database validation scripts
```

## Important scope and production-readiness notes

This is an integrated development baseline, not a production-certified bus booking product. Before real passenger transactions or production deployment, complete and test: passenger account ownership/self-service authorization; payment provider integration, settlement and refunds; booking cancellation, ticket issuance and check-in; seat-map selection and availability APIs; hold-expiry worker; GPS ingestion and driver app; audit event wiring; complete role/permission matrix; DB least privilege; login throttling and token lifecycle; TLS/secrets management; backups/restore drills; observability; load/concurrency tests; disaster recovery; data retention/privacy policy; and security review.

The frontend, Kafka/CDC, Airflow, warehouse, analytics and ML components are intentionally labeled starter implementations where full business workflows or integration testing remain. Validate each profile independently before combining them on a workstation.
