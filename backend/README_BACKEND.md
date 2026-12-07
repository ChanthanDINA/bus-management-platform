# Milestone 2 – FastAPI Backend

## Requirements
- PostgreSQL 17 database from Milestone 1 already deployed
- Python 3.11+ for local execution, or Docker
- `.env` configured in project root

## Configure environment
Add these settings to the project root `.env`:

```env
DATABASE_URL=postgresql+psycopg://bmp_admin:YOUR_PASSWORD@localhost:5432/bus_management_db
JWT_SECRET_KEY=replace_with_a_long_random_secret
ACCESS_TOKEN_MINUTES=30
CORS_ORIGINS=http://localhost:3000,http://localhost:5173
```

For local development:

```powershell
py -3.11 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -e .[dev]
```

## Create the first administrator

```powershell
$env:DATABASE_URL = "postgresql+psycopg://bmp_admin:YOUR_PASSWORD@localhost:5432/bus_management_db"
$env:ADMIN_USERNAME = "bmpadmin"
$env:ADMIN_EMAIL = "admin@bmp.local"
$env:ADMIN_FULL_NAME = "BMP System Administrator"
$env:ADMIN_PASSWORD = "Use-A-Long-Unique-Password"
python .\backend\scripts\create_admin.py
```

Run the script from the repository root. If using a URL with special characters,
URL-encode the password.

## Run locally

From the repository root:

```powershell
$env:DATABASE_URL = "postgresql+psycopg://bmp_admin:YOUR_PASSWORD@localhost:5432/bus_management_db"
$env:JWT_SECRET_KEY = "replace_with_a_long_random_secret"
uvicorn app.main:app --app-dir backend --reload --host 0.0.0.0 --port 8000
```

Open:
- Swagger UI: http://localhost:8000/docs
- Liveness: http://localhost:8000/health/live
- Readiness: http://localhost:8000/health/ready

## API overview

| Method | Path | Purpose |
|---|---|---|
| POST | `/api/v1/auth/login` | Login and obtain JWT |
| GET | `/api/v1/auth/me` | Current user profile |
| GET/POST | `/api/v1/fleet/buses` | List/create buses |
| GET/POST | `/api/v1/fleet/drivers` | List/create drivers |
| GET/POST | `/api/v1/network/stations` | List/create stations |
| GET/POST | `/api/v1/network/routes` | List/create routes |
| GET/POST | `/api/v1/trips` | List/create trips |
| POST | `/api/v1/bookings` | Create booking and hold seat |
| GET | `/api/v1/bookings/{id}` | Read booking |

## Login example

```powershell
$body = @{
  username = "bmpadmin"
  password = "Use-A-Long-Unique-Password"
} | ConvertTo-Json

$token = Invoke-RestMethod `
  -Method Post `
  -Uri http://localhost:8000/api/v1/auth/login `
  -ContentType "application/json" `
  -Body $body

$headers = @{ Authorization = "Bearer $($token.access_token)" }
Invoke-RestMethod -Uri http://localhost:8000/api/v1/auth/me -Headers $headers
```

## Docker backend

Build and run the API service after adding the backend service to Compose:

```powershell
docker compose build api
docker compose up -d api
docker compose logs -f api
```

## Important scope notes

This milestone provides the backend foundation and initial CRUD/use-case APIs.
It is not yet a complete production booking/payment platform.

Before production:
- Implement database least-privilege roles and secret management.
- Add refresh-token/session revocation and login throttling.
- Add complete permission-level RBAC rather than role-only checks.
- Add driver assignment periods to `operations.driver_assignments` in the same
  transaction as trip creation (this is needed for the driver overlap constraint).
- Passenger self-service booking is intentionally not enabled yet; current booking creation is restricted to ADMIN/OPERATOR until account-to-passenger ownership and authorization are implemented.
- Add payment provider integration and idempotency.
- Add audit event writes for all sensitive mutations.
- Add booking cancellation, hold expiry worker, ticket issuance and check-in.
- Add structured logging, metrics, rate limits and integration tests.
- Configure TLS and production CORS allowlists.
