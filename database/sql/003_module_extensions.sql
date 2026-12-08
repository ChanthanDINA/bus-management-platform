-- =============================================================================
-- 003_module_extensions.sql
-- Fills the data gaps for the 10 operational modules:
--   Fleet        : insurance / registration documents with expiry
--   Drivers      : driver name + phone, attendance
--   Trips        : delay / cancellation incidents
--   Maintenance  : spare parts catalogue, parts usage, vehicle inspections
--   Expenses     : driver-linked expenses
--   Tracking     : geofences
--   Admin        : system configuration
-- Idempotent: safe to run on an existing database.
-- =============================================================================
BEGIN;

-- ---------- Fleet: statutory documents ----------
CREATE TABLE IF NOT EXISTS fleet.bus_documents (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  bus_id           uuid NOT NULL REFERENCES fleet.buses(id) ON DELETE CASCADE,
  document_type    varchar(30) NOT NULL
                   CHECK (document_type IN ('INSURANCE','REGISTRATION','ROAD_PERMIT','INSPECTION_CERTIFICATE')),
  document_number  varchar(100) NOT NULL,
  provider         varchar(150),
  issued_date      date,
  expiry_date      date NOT NULL,
  created_at       timestamptz NOT NULL DEFAULT now(),
  UNIQUE (document_type, document_number),
  CHECK (issued_date IS NULL OR expiry_date > issued_date)
);
CREATE INDEX IF NOT EXISTS ix_bus_documents_expiry ON fleet.bus_documents (expiry_date);

-- ---------- Drivers & staff ----------
ALTER TABLE fleet.drivers ADD COLUMN IF NOT EXISTS full_name varchar(200);
ALTER TABLE fleet.drivers ADD COLUMN IF NOT EXISTS phone varchar(30);

CREATE TABLE IF NOT EXISTS fleet.driver_attendance (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  driver_id     uuid NOT NULL REFERENCES fleet.drivers(id) ON DELETE CASCADE,
  work_date     date NOT NULL,
  check_in_at   timestamptz,
  check_out_at  timestamptz,
  status        varchar(20) NOT NULL CHECK (status IN ('PRESENT','LATE','ABSENT','LEAVE')),
  notes         text,
  UNIQUE (driver_id, work_date),
  CHECK (check_out_at IS NULL OR check_in_at IS NULL OR check_out_at >= check_in_at)
);

-- ---------- Trips: delays & cancellations ----------
CREATE TABLE IF NOT EXISTS operations.trip_incidents (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id        uuid NOT NULL REFERENCES operations.trips(id) ON DELETE CASCADE,
  incident_type  varchar(20) NOT NULL CHECK (incident_type IN ('DELAY','CANCELLATION','BREAKDOWN','ACCIDENT','OTHER')),
  delay_minutes  integer NOT NULL DEFAULT 0 CHECK (delay_minutes >= 0),
  reason         text NOT NULL,
  reported_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ix_trip_incidents_trip ON operations.trip_incidents (trip_id);

-- ---------- Maintenance: parts & inspections ----------
CREATE TABLE IF NOT EXISTS maintenance.spare_parts (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  part_number     varchar(50) NOT NULL UNIQUE,
  part_name       varchar(150) NOT NULL,
  category        varchar(50) NOT NULL,
  unit            varchar(20) NOT NULL DEFAULT 'pcs',
  stock_quantity  integer NOT NULL DEFAULT 0 CHECK (stock_quantity >= 0),
  reorder_level   integer NOT NULL DEFAULT 0 CHECK (reorder_level >= 0),
  unit_cost       numeric(12,2) NOT NULL CHECK (unit_cost >= 0),
  currency        char(3) NOT NULL DEFAULT 'USD' CHECK (currency IN ('USD','KHR'))
);

CREATE TABLE IF NOT EXISTS maintenance.part_usages (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  maintenance_order_id  uuid NOT NULL REFERENCES maintenance.maintenance_orders(id) ON DELETE CASCADE,
  spare_part_id         uuid NOT NULL REFERENCES maintenance.spare_parts(id) ON DELETE RESTRICT,
  quantity              integer NOT NULL CHECK (quantity > 0),
  unit_cost             numeric(12,2) NOT NULL CHECK (unit_cost >= 0)
);

CREATE TABLE IF NOT EXISTS maintenance.inspections (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  bus_id           uuid NOT NULL REFERENCES fleet.buses(id) ON DELETE CASCADE,
  inspection_date  date NOT NULL,
  inspection_type  varchar(20) NOT NULL CHECK (inspection_type IN ('DAILY','PERIODIC','REGULATORY')),
  inspector_name   varchar(150) NOT NULL,
  result           varchar(20) NOT NULL CHECK (result IN ('PASS','FAIL','CONDITIONAL')),
  odometer         numeric(12,1) CHECK (odometer >= 0),
  next_due_date    date,
  notes            text
);
CREATE INDEX IF NOT EXISTS ix_inspections_bus_date ON maintenance.inspections (bus_id, inspection_date DESC);

-- ---------- Expenses: optional link to the driver who incurred them ----------
ALTER TABLE finance.expenses ADD COLUMN IF NOT EXISTS driver_id uuid REFERENCES fleet.drivers(id) ON DELETE SET NULL;

-- ---------- Tracking: geofences ----------
CREATE TABLE IF NOT EXISTS tracking.geofences (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  geofence_name  varchar(150) NOT NULL UNIQUE,
  station_id     uuid REFERENCES network.stations(id) ON DELETE SET NULL,
  latitude       numeric(9,6) NOT NULL CHECK (latitude BETWEEN -90 AND 90),
  longitude      numeric(9,6) NOT NULL CHECK (longitude BETWEEN -180 AND 180),
  radius_m       integer NOT NULL CHECK (radius_m > 0),
  is_active      boolean NOT NULL DEFAULT true
);

-- ---------- Administration: configuration ----------
CREATE TABLE IF NOT EXISTS iam.system_settings (
  setting_key    varchar(100) PRIMARY KEY,
  setting_value  text NOT NULL,
  category       varchar(50) NOT NULL,
  description    text,
  updated_at     timestamptz NOT NULL DEFAULT now()
);

-- ---------- Reference data ----------
INSERT INTO iam.system_settings (setting_key, setting_value, category, description) VALUES
  ('booking.hold_minutes',          '10',   'Booking',  'Minutes a seat stays on hold before payment'),
  ('booking.cancellation_cutoff_h', '6',    'Booking',  'Hours before departure after which cancellations are not refundable'),
  ('booking.refund_percent',        '80',   'Booking',  'Refund percentage for eligible cancellations'),
  ('finance.default_currency',      'USD',  'Finance',  'Currency used for reporting'),
  ('fleet.document_warning_days',   '30',   'Fleet',    'Days before expiry to flag insurance / registration'),
  ('drivers.licence_warning_days',  '60',   'Drivers',  'Days before expiry to flag a driving licence'),
  ('tracking.gps_interval_seconds', '30',   'Tracking', 'Expected interval between GPS pings'),
  ('tracking.speed_limit_kmh',      '90',   'Tracking', 'Speed above which a vehicle is flagged'),
  ('security.access_token_minutes', '30',   'Security', 'JWT access token lifetime'),
  ('maintenance.service_interval_km','10000','Maintenance','Distance between preventive services')
ON CONFLICT (setting_key) DO NOTHING;

INSERT INTO tracking.geofences (geofence_name, station_id, latitude, longitude, radius_m)
SELECT s.station_name || ' zone', s.id, s.latitude, s.longitude, 500
FROM network.stations s
WHERE s.latitude IS NOT NULL
ON CONFLICT (geofence_name) DO NOTHING;

INSERT INTO maintenance.spare_parts (part_number, part_name, category, unit, stock_quantity, reorder_level, unit_cost) VALUES
  ('BRK-PAD-01', 'Brake pad set (front)',      'Brakes',     'set',   14, 6,  85.00),
  ('BRK-DSC-02', 'Brake disc',                 'Brakes',     'pcs',    4, 4, 140.00),
  ('FLT-OIL-01', 'Engine oil filter',          'Filters',    'pcs',   32, 10, 12.50),
  ('FLT-AIR-02', 'Air filter',                 'Filters',    'pcs',    9, 8,  26.00),
  ('FLT-FUL-03', 'Fuel filter',                'Filters',    'pcs',   18, 8,  19.00),
  ('OIL-ENG-15', 'Engine oil 15W-40',          'Fluids',     'litre', 220, 80, 4.20),
  ('TYR-295-80', 'Tyre 295/80 R22.5',          'Tyres',      'pcs',    7, 8, 310.00),
  ('BAT-24V-01', 'Battery 24V 200Ah',          'Electrical', 'pcs',    3, 2, 260.00),
  ('BLT-ALT-01', 'Alternator belt',            'Engine',     'pcs',   11, 4,  38.00),
  ('AC-COMP-01', 'A/C compressor',             'Climate',    'pcs',    1, 1, 690.00),
  ('LGT-HDL-01', 'Headlight assembly',         'Electrical', 'pcs',    6, 2,  95.00),
  ('WPR-BLD-01', 'Wiper blade',                'Body',       'pcs',   24, 10,  9.00)
ON CONFLICT (part_number) DO NOTHING;

COMMIT;
