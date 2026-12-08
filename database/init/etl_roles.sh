#!/bin/sh
# Creates (or updates) the least-privilege accounts used by the analytics pipeline.
#   bmp_etl  : read-only on operational schemas + write to integration.etl_runs (Airflow ETL)
#   airflow  : owns the separate "airflow" metadata database
# Runs automatically on a fresh PostgreSQL volume (docker-entrypoint-initdb.d) and is safe
# to re-run: scripts/start-analytics.ps1 executes it against an existing database.
set -eu
: "${ETL_DB_PASSWORD:?ETL_DB_PASSWORD is required}"
: "${AIRFLOW_DB_PASSWORD:?AIRFLOW_DB_PASSWORD is required}"

psql -v ON_ERROR_STOP=1 -q --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" \
     -v etl_pw="$ETL_DB_PASSWORD" -v af_pw="$AIRFLOW_DB_PASSWORD" <<'SQL'
SELECT format('CREATE ROLE bmp_etl LOGIN PASSWORD %L', :'etl_pw') WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'bmp_etl') \gexec
SELECT format('ALTER ROLE bmp_etl WITH LOGIN PASSWORD %L', :'etl_pw') \gexec
SELECT format('CREATE ROLE airflow LOGIN PASSWORD %L', :'af_pw') WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'airflow') \gexec
SELECT format('ALTER ROLE airflow WITH LOGIN PASSWORD %L', :'af_pw') \gexec
SELECT 'CREATE DATABASE airflow OWNER airflow' WHERE NOT EXISTS (SELECT 1 FROM pg_database WHERE datname = 'airflow') \gexec

SELECT format('GRANT CONNECT ON DATABASE %I TO bmp_etl', current_database()) \gexec
DO $$
DECLARE s text;
BEGIN
  FOREACH s IN ARRAY ARRAY['fleet', 'network', 'operations', 'booking', 'finance', 'maintenance', 'tracking'] LOOP
    EXECUTE format('GRANT USAGE ON SCHEMA %I TO bmp_etl', s);
    EXECUTE format('GRANT SELECT ON ALL TABLES IN SCHEMA %I TO bmp_etl', s);
    EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA %I GRANT SELECT ON TABLES TO bmp_etl', s);
  END LOOP;
END $$;
-- Run log only; no other write access.
GRANT USAGE ON SCHEMA integration TO bmp_etl;
GRANT SELECT, INSERT, UPDATE ON integration.etl_runs TO bmp_etl;
GRANT USAGE ON SEQUENCE integration.etl_runs_id_seq TO bmp_etl;
SQL
echo "ETL roles ready: bmp_etl (read-only), airflow (metadata database)"
