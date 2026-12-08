-- =============================================================================
-- 005_analytics_etl.sql
-- PostgreSQL is the system of record; Airflow copies it to ClickHouse for analytics.
--  * updated_at + trigger on every table the ETL loads incrementally, so changed rows
--    can be found with a watermark (WHERE updated_at > last load)
--  * indexes on those watermark columns
--  * integration.etl_runs: one row per table per ETL run (read by the console's monitoring)
-- Idempotent.
-- =============================================================================
BEGIN;

DO $$
DECLARE
  t text;
  tables text[] := ARRAY[
    'booking.booking_seats', 'booking.tickets', 'finance.payments', 'finance.refunds', 'finance.expenses',
    'maintenance.fuel_transactions', 'maintenance.maintenance_orders', 'maintenance.inspections',
    'maintenance.part_usages', 'maintenance.spare_parts', 'fleet.driver_attendance', 'fleet.bus_documents',
    'operations.trip_incidents', 'operations.trip_drivers', 'network.stations'];
  has_created boolean;
BEGIN
  FOREACH t IN ARRAY tables LOOP
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                   WHERE table_schema || '.' || table_name = t AND column_name = 'updated_at') THEN
      EXECUTE format('ALTER TABLE %s ADD COLUMN updated_at timestamptz NOT NULL DEFAULT now()', t);
      SELECT EXISTS (SELECT 1 FROM information_schema.columns
                     WHERE table_schema || '.' || table_name = t AND column_name = 'created_at') INTO has_created;
      -- Existing rows: the best available "last changed" time (before the trigger exists).
      IF has_created THEN
        EXECUTE format('UPDATE %s SET updated_at = created_at WHERE created_at IS NOT NULL', t);
      END IF;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgrelid = t::regclass AND tgname = 'trg_set_updated_at') THEN
      EXECUTE format('CREATE TRIGGER trg_set_updated_at BEFORE UPDATE ON %s FOR EACH ROW EXECUTE FUNCTION public.set_updated_at()', t);
    END IF;
    EXECUTE format('CREATE INDEX IF NOT EXISTS %I ON %s (updated_at)', 'ix_' || replace(t, '.', '_') || '_updated_at', t);
  END LOOP;
END $$;

-- Tables that already had updated_at also need the watermark index.
CREATE INDEX IF NOT EXISTS ix_operations_trips_updated_at ON operations.trips (updated_at);
CREATE INDEX IF NOT EXISTS ix_booking_bookings_updated_at ON booking.bookings (updated_at);
CREATE INDEX IF NOT EXISTS ix_fleet_buses_updated_at ON fleet.buses (updated_at);
CREATE INDEX IF NOT EXISTS ix_fleet_drivers_updated_at ON fleet.drivers (updated_at);
CREATE INDEX IF NOT EXISTS ix_network_routes_updated_at ON network.routes (updated_at);

CREATE TABLE IF NOT EXISTS integration.etl_runs (
  id            bigserial PRIMARY KEY,
  dag_id        varchar(100) NOT NULL,
  run_id        varchar(250) NOT NULL,
  table_name    varchar(100) NOT NULL,
  load_mode     varchar(20)  NOT NULL CHECK (load_mode IN ('incremental', 'append', 'full', 'mart', 'check')),
  rows_read     bigint NOT NULL DEFAULT 0,
  watermark_from timestamptz,
  started_at    timestamptz NOT NULL DEFAULT now(),
  finished_at   timestamptz,
  status        varchar(20) NOT NULL CHECK (status IN ('RUNNING', 'SUCCESS', 'FAILED')),
  message       text
);
CREATE INDEX IF NOT EXISTS ix_etl_runs_table_time ON integration.etl_runs (table_name, started_at DESC);

COMMIT;
