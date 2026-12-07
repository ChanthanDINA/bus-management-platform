-- Bus Management Platform | PostgreSQL 17 + PostGIS
-- Initial schema. Run only against a NEW, EMPTY database.
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS btree_gist;

SET TIME ZONE 'UTC';

CREATE SCHEMA IF NOT EXISTS iam;
CREATE SCHEMA IF NOT EXISTS fleet;
CREATE SCHEMA IF NOT EXISTS network;
CREATE SCHEMA IF NOT EXISTS operations;
CREATE SCHEMA IF NOT EXISTS booking;
CREATE SCHEMA IF NOT EXISTS finance;
CREATE SCHEMA IF NOT EXISTS maintenance;
CREATE SCHEMA IF NOT EXISTS tracking;
CREATE SCHEMA IF NOT EXISTS audit;
CREATE SCHEMA IF NOT EXISTS integration;

-- Common updated_at trigger.
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

-- IAM
CREATE TABLE iam.users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  username varchar(100) NOT NULL UNIQUE,
  email varchar(255) UNIQUE,
  password_hash text NOT NULL,
  full_name varchar(200) NOT NULL,
  phone varchar(30),
  status varchar(20) NOT NULL DEFAULT 'ACTIVE'
    CHECK (status IN ('ACTIVE','INACTIVE','LOCKED')),
  last_login_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE iam.roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  role_code varchar(50) NOT NULL UNIQUE,
  role_name varchar(100) NOT NULL,
  description text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE iam.permissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  permission_code varchar(100) NOT NULL UNIQUE,
  description text
);
CREATE TABLE iam.user_roles (
  user_id uuid NOT NULL REFERENCES iam.users(id) ON DELETE CASCADE,
  role_id uuid NOT NULL REFERENCES iam.roles(id) ON DELETE RESTRICT,
  assigned_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, role_id)
);
CREATE TABLE iam.role_permissions (
  role_id uuid NOT NULL REFERENCES iam.roles(id) ON DELETE CASCADE,
  permission_id uuid NOT NULL REFERENCES iam.permissions(id) ON DELETE CASCADE,
  PRIMARY KEY (role_id, permission_id)
);
CREATE TRIGGER trg_users_updated_at BEFORE UPDATE ON iam.users
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Fleet
CREATE TABLE fleet.bus_types (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  type_code varchar(30) NOT NULL UNIQUE,
  type_name varchar(100) NOT NULL UNIQUE,
  description text,
  default_capacity integer NOT NULL CHECK (default_capacity > 0)
);
CREATE TABLE fleet.buses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  bus_code varchar(50) NOT NULL UNIQUE,
  registration_number varchar(50) NOT NULL UNIQUE,
  bus_type_id uuid REFERENCES fleet.bus_types(id) ON DELETE RESTRICT,
  manufacturer varchar(100),
  model varchar(100),
  manufacturing_year integer CHECK (manufacturing_year BETWEEN 1950 AND 2100),
  seating_capacity integer NOT NULL CHECK (seating_capacity > 0),
  fuel_type varchar(30) CHECK (fuel_type IN ('DIESEL','PETROL','ELECTRIC','HYBRID','OTHER')),
  current_odometer numeric(14,2) NOT NULL DEFAULT 0 CHECK (current_odometer >= 0),
  status varchar(30) NOT NULL DEFAULT 'AVAILABLE'
    CHECK (status IN ('AVAILABLE','ASSIGNED','IN_SERVICE','UNDER_MAINTENANCE','RETIRED')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE fleet.bus_seats (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  bus_id uuid NOT NULL REFERENCES fleet.buses(id) ON DELETE CASCADE,
  seat_number varchar(20) NOT NULL,
  seat_type varchar(30) NOT NULL DEFAULT 'STANDARD'
    CHECK (seat_type IN ('STANDARD','VIP','SLEEPER','ACCESSIBLE','CREW')),
  is_active boolean NOT NULL DEFAULT true,
  UNIQUE (bus_id, seat_number),
  UNIQUE (id, bus_id)
);
CREATE TABLE fleet.drivers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid UNIQUE REFERENCES iam.users(id) ON DELETE SET NULL,
  employee_number varchar(50) NOT NULL UNIQUE,
  license_number varchar(100) NOT NULL UNIQUE,
  license_expiry date,
  employment_status varchar(20) NOT NULL DEFAULT 'ACTIVE'
    CHECK (employment_status IN ('ACTIVE','INACTIVE','SUSPENDED')),
  hire_date date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TRIGGER trg_buses_updated_at BEFORE UPDATE ON fleet.buses
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_drivers_updated_at BEFORE UPDATE ON fleet.drivers
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Network
CREATE TABLE network.stations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  station_code varchar(50) NOT NULL UNIQUE,
  station_name varchar(150) NOT NULL,
  province varchar(100) NOT NULL,
  address text,
  latitude numeric(10,7) CHECK (latitude BETWEEN -90 AND 90),
  longitude numeric(10,7) CHECK (longitude BETWEEN -180 AND 180),
  location geography(point,4326),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((latitude IS NULL AND longitude IS NULL) OR
         (latitude IS NOT NULL AND longitude IS NOT NULL))
);
CREATE INDEX idx_stations_location ON network.stations USING gist(location);
CREATE TABLE network.routes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  route_code varchar(50) NOT NULL UNIQUE,
  route_name varchar(150) NOT NULL,
  origin_station_id uuid NOT NULL REFERENCES network.stations(id) ON DELETE RESTRICT,
  destination_station_id uuid NOT NULL REFERENCES network.stations(id) ON DELETE RESTRICT,
  distance_km numeric(10,2) CHECK (distance_km > 0),
  estimated_duration_minutes integer CHECK (estimated_duration_minutes > 0),
  base_fare numeric(18,2) NOT NULL CHECK (base_fare >= 0),
  currency char(3) NOT NULL DEFAULT 'USD' CHECK (currency IN ('USD','KHR')),
  status varchar(20) NOT NULL DEFAULT 'ACTIVE'
    CHECK (status IN ('ACTIVE','INACTIVE','SUSPENDED')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (origin_station_id <> destination_station_id)
);
CREATE TABLE network.route_stops (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  route_id uuid NOT NULL REFERENCES network.routes(id) ON DELETE CASCADE,
  station_id uuid NOT NULL REFERENCES network.stations(id) ON DELETE RESTRICT,
  stop_sequence integer NOT NULL CHECK (stop_sequence > 0),
  arrival_offset_minutes integer CHECK (arrival_offset_minutes >= 0),
  departure_offset_minutes integer CHECK (departure_offset_minutes >= 0),
  UNIQUE (route_id, stop_sequence),
  UNIQUE (route_id, station_id)
);
CREATE TRIGGER trg_routes_updated_at BEFORE UPDATE ON network.routes
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Operations and conflict-safe scheduling.
CREATE TABLE operations.trips (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_number varchar(50) NOT NULL UNIQUE,
  route_id uuid NOT NULL REFERENCES network.routes(id) ON DELETE RESTRICT,
  bus_id uuid NOT NULL REFERENCES fleet.buses(id) ON DELETE RESTRICT,
  departure_at timestamptz NOT NULL,
  expected_arrival_at timestamptz NOT NULL,
  actual_departure_at timestamptz,
  actual_arrival_at timestamptz,
  trip_status varchar(30) NOT NULL DEFAULT 'SCHEDULED'
    CHECK (trip_status IN ('SCHEDULED','BOARDING','IN_PROGRESS','COMPLETED','DELAYED','CANCELLED')),
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (expected_arrival_at > departure_at),
  CHECK (actual_arrival_at IS NULL OR actual_departure_at IS NULL OR actual_arrival_at >= actual_departure_at),
  UNIQUE (id, bus_id)
);
-- Half-open time range [departure, arrival) permits back-to-back trips.
ALTER TABLE operations.trips
  ADD CONSTRAINT ex_bus_trip_overlap
  EXCLUDE USING gist (
    bus_id WITH =,
    tstzrange(departure_at, expected_arrival_at, '[)') WITH &&
  )
  WHERE (trip_status <> 'CANCELLED');
CREATE TABLE operations.trip_drivers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id uuid NOT NULL REFERENCES operations.trips(id) ON DELETE CASCADE,
  driver_id uuid NOT NULL REFERENCES fleet.drivers(id) ON DELETE RESTRICT,
  assignment_role varchar(20) NOT NULL DEFAULT 'PRIMARY'
    CHECK (assignment_role IN ('PRIMARY','SECONDARY','RELIEF')),
  assigned_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (trip_id, driver_id)
);
CREATE TABLE operations.driver_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id uuid NOT NULL REFERENCES operations.trips(id) ON DELETE CASCADE,
  driver_id uuid NOT NULL REFERENCES fleet.drivers(id) ON DELETE RESTRICT,
  duty_period tstzrange NOT NULL,
  assignment_role varchar(20) NOT NULL DEFAULT 'PRIMARY'
    CHECK (assignment_role IN ('PRIMARY','SECONDARY','RELIEF')),
  CHECK (NOT isempty(duty_period)),
  CHECK (lower(duty_period) IS NOT NULL AND upper(duty_period) IS NOT NULL),
  EXCLUDE USING gist (
    driver_id WITH =,
    duty_period WITH &&
  )
);
CREATE INDEX idx_trips_departure ON operations.trips(departure_at);
CREATE INDEX idx_trips_bus_departure ON operations.trips(bus_id, departure_at);
CREATE INDEX idx_trips_status ON operations.trips(trip_status);
CREATE TRIGGER trg_trips_updated_at BEFORE UPDATE ON operations.trips
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Booking
CREATE TABLE booking.passengers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid UNIQUE REFERENCES iam.users(id) ON DELETE SET NULL,
  passenger_code varchar(50) UNIQUE,
  full_name varchar(200) NOT NULL,
  phone varchar(30),
  email varchar(255),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE booking.bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_number varchar(50) NOT NULL UNIQUE,
  passenger_id uuid NOT NULL REFERENCES booking.passengers(id) ON DELETE RESTRICT,
  trip_id uuid NOT NULL REFERENCES operations.trips(id) ON DELETE RESTRICT,
  booking_status varchar(30) NOT NULL DEFAULT 'PENDING'
    CHECK (booking_status IN ('PENDING','CONFIRMED','CANCELLED','EXPIRED','COMPLETED')),
  booking_channel varchar(30) NOT NULL DEFAULT 'WEB'
    CHECK (booking_channel IN ('WEB','MOBILE','COUNTER','AGENT','CALL_CENTER')),
  total_amount numeric(18,2) NOT NULL CHECK (total_amount >= 0),
  currency char(3) NOT NULL DEFAULT 'USD' CHECK (currency IN ('USD','KHR')),
  expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, trip_id)
);
CREATE TABLE booking.booking_seats (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id uuid NOT NULL,
  trip_id uuid NOT NULL,
  bus_id uuid NOT NULL,
  seat_id uuid NOT NULL,
  fare_amount numeric(18,2) NOT NULL CHECK (fare_amount >= 0),
  seat_status varchar(20) NOT NULL DEFAULT 'HELD'
    CHECK (seat_status IN ('HELD','CONFIRMED','CANCELLED','EXPIRED')),
  hold_expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (booking_id, trip_id) REFERENCES booking.bookings(id, trip_id) ON DELETE CASCADE,
  FOREIGN KEY (trip_id, bus_id) REFERENCES operations.trips(id, bus_id) ON DELETE RESTRICT,
  FOREIGN KEY (seat_id, bus_id) REFERENCES fleet.bus_seats(id, bus_id) ON DELETE RESTRICT,
  UNIQUE (id, booking_id),
  UNIQUE (id, trip_id)
);
-- HELD allocations are active only until their expiry; the booking service must
-- expire stale holds before attempting a new allocation.
CREATE UNIQUE INDEX uq_active_trip_seat
ON booking.booking_seats(trip_id, seat_id)
WHERE seat_status IN ('HELD','CONFIRMED');
CREATE INDEX idx_booking_seats_booking ON booking.booking_seats(booking_id);
CREATE INDEX idx_bookings_passenger_created ON booking.bookings(passenger_id, created_at DESC);
CREATE INDEX idx_bookings_trip_status ON booking.bookings(trip_id, booking_status);

-- Transaction-safe seat hold API.
-- Caller must create the booking first in the same transaction.
-- The trip row lock serializes competing hold requests for the same trip;
-- the unique active-seat index remains the final integrity guard.
CREATE OR REPLACE FUNCTION booking.hold_seat(
  p_booking_id uuid,
  p_trip_id uuid,
  p_seat_id uuid,
  p_fare_amount numeric(18,2),
  p_hold_minutes integer DEFAULT 10
)
RETURNS uuid
LANGUAGE plpgsql
AS $$
DECLARE
  v_bus_id uuid;
  v_booking_trip uuid;
  v_booking_status varchar(30);
  v_seat_active boolean;
  v_allocation_id uuid;
BEGIN
  IF p_hold_minutes < 1 OR p_hold_minutes > 60 THEN
    RAISE EXCEPTION 'Hold duration must be between 1 and 60 minutes';
  END IF;
  IF p_fare_amount < 0 THEN
    RAISE EXCEPTION 'Fare cannot be negative';
  END IF;

  SELECT bus_id INTO v_bus_id
  FROM operations.trips
  WHERE id = p_trip_id
    AND trip_status IN ('SCHEDULED','BOARDING')
    AND departure_at > now()
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Trip does not exist or is not bookable';
  END IF;

  SELECT trip_id, booking_status INTO v_booking_trip, v_booking_status
  FROM booking.bookings
  WHERE id = p_booking_id
  FOR UPDATE;

  IF NOT FOUND OR v_booking_trip <> p_trip_id THEN
    RAISE EXCEPTION 'Booking does not exist or belongs to another trip';
  END IF;
  IF v_booking_status NOT IN ('PENDING','CONFIRMED') THEN
    RAISE EXCEPTION 'Booking status % cannot hold a seat', v_booking_status;
  END IF;

  SELECT is_active INTO v_seat_active
  FROM fleet.bus_seats
  WHERE id = p_seat_id AND bus_id = v_bus_id
  FOR SHARE;

  IF NOT FOUND OR NOT v_seat_active THEN
    RAISE EXCEPTION 'Seat does not belong to the trip bus or is inactive';
  END IF;

  UPDATE booking.booking_seats
  SET seat_status = 'EXPIRED'
  WHERE trip_id = p_trip_id
    AND seat_id = p_seat_id
    AND seat_status = 'HELD'
    AND hold_expires_at <= now();

  INSERT INTO booking.booking_seats
    (booking_id, trip_id, bus_id, seat_id, fare_amount, seat_status, hold_expires_at)
  VALUES
    (p_booking_id, p_trip_id, v_bus_id, p_seat_id, p_fare_amount,
     'HELD', now() + make_interval(mins => p_hold_minutes))
  RETURNING id INTO v_allocation_id;

  RETURN v_allocation_id;
END;
$$;

CREATE TABLE booking.tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_number varchar(80) NOT NULL UNIQUE,
  booking_seat_id uuid NOT NULL UNIQUE REFERENCES booking.booking_seats(id) ON DELETE RESTRICT,
  ticket_status varchar(20) NOT NULL DEFAULT 'ISSUED'
    CHECK (ticket_status IN ('ISSUED','USED','CANCELLED','REFUNDED')),
  issued_at timestamptz NOT NULL DEFAULT now(),
  checked_in_at timestamptz
);
CREATE TRIGGER trg_bookings_updated_at BEFORE UPDATE ON booking.bookings
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Finance and FX history
CREATE TABLE finance.exchange_rates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  base_currency char(3) NOT NULL,
  quote_currency char(3) NOT NULL,
  rate numeric(20,8) NOT NULL CHECK (rate > 0),
  effective_from timestamptz NOT NULL,
  effective_to timestamptz,
  source varchar(100) NOT NULL DEFAULT 'SYSTEM_INITIAL',
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (base_currency <> quote_currency),
  CHECK (effective_to IS NULL OR effective_to > effective_from),
  UNIQUE (base_currency, quote_currency, effective_from)
);
ALTER TABLE finance.exchange_rates
  ADD CONSTRAINT ex_exchange_rate_period
  EXCLUDE USING gist (
    base_currency WITH =,
    quote_currency WITH =,
    tstzrange(effective_from, COALESCE(effective_to, 'infinity'::timestamptz), '[)') WITH &&
  );
CREATE TABLE finance.payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_reference varchar(100) NOT NULL UNIQUE,
  booking_id uuid NOT NULL REFERENCES booking.bookings(id) ON DELETE RESTRICT,
  amount numeric(18,2) NOT NULL CHECK (amount > 0),
  currency char(3) NOT NULL CHECK (currency IN ('USD','KHR')),
  payment_method varchar(30) NOT NULL
    CHECK (payment_method IN ('CASH','BANK_TRANSFER','KHQR','CARD','OTHER')),
  payment_status varchar(30) NOT NULL DEFAULT 'PENDING'
    CHECK (payment_status IN ('PENDING','SUCCESS','FAILED','PARTIALLY_REFUNDED','REFUNDED')),
  provider_reference varchar(150),
  paid_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE OR REPLACE FUNCTION public.guard_refund_amount()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  v_paid numeric(18,2);
  v_currency char(3);
  v_refunded numeric(18,2);
BEGIN
  SELECT amount, currency INTO v_paid, v_currency
  FROM finance.payments WHERE id = NEW.payment_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Payment % does not exist', NEW.payment_id;
  END IF;
  IF NEW.currency <> v_currency THEN
    RAISE EXCEPTION 'Refund currency must match payment currency';
  END IF;
  SELECT COALESCE(sum(amount),0) INTO v_refunded
  FROM finance.refunds
  WHERE payment_id = NEW.payment_id
    AND id IS DISTINCT FROM NEW.id
    AND refund_status IN ('PENDING','SUCCESS');
  IF v_refunded + NEW.amount > v_paid THEN
    RAISE EXCEPTION 'Refund total exceeds payment amount';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TABLE finance.refunds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_id uuid NOT NULL REFERENCES finance.payments(id) ON DELETE RESTRICT,
  refund_reference varchar(100) NOT NULL UNIQUE,
  amount numeric(18,2) NOT NULL CHECK (amount > 0),
  currency char(3) NOT NULL CHECK (currency IN ('USD','KHR')),
  refund_status varchar(20) NOT NULL DEFAULT 'PENDING'
    CHECK (refund_status IN ('PENDING','SUCCESS','FAILED')),
  refunded_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE finance.expense_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category_code varchar(50) NOT NULL UNIQUE,
  category_name varchar(100) NOT NULL
);
CREATE TABLE finance.expenses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  expense_reference varchar(100) NOT NULL UNIQUE,
  category_id uuid NOT NULL REFERENCES finance.expense_categories(id) ON DELETE RESTRICT,
  bus_id uuid REFERENCES fleet.buses(id) ON DELETE RESTRICT,
  trip_id uuid REFERENCES operations.trips(id) ON DELETE RESTRICT,
  amount numeric(18,2) NOT NULL CHECK (amount >= 0),
  currency char(3) NOT NULL CHECK (currency IN ('USD','KHR')),
  description text,
  expense_date date NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_payments_booking ON finance.payments(booking_id);
CREATE INDEX idx_refunds_payment ON finance.refunds(payment_id);
CREATE INDEX idx_expenses_date ON finance.expenses(expense_date);
CREATE TRIGGER trg_refund_amount_guard BEFORE INSERT OR UPDATE ON finance.refunds
FOR EACH ROW EXECUTE FUNCTION public.guard_refund_amount();

-- Maintenance and fuel
CREATE TABLE maintenance.maintenance_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  maintenance_number varchar(50) NOT NULL UNIQUE,
  bus_id uuid NOT NULL REFERENCES fleet.buses(id) ON DELETE RESTRICT,
  maintenance_type varchar(30) NOT NULL
    CHECK (maintenance_type IN ('PREVENTIVE','CORRECTIVE','INSPECTION','EMERGENCY')),
  description text,
  scheduled_date date,
  started_at timestamptz,
  completed_at timestamptz,
  odometer numeric(14,2) CHECK (odometer >= 0),
  maintenance_cost numeric(18,2) NOT NULL DEFAULT 0 CHECK (maintenance_cost >= 0),
  currency char(3) NOT NULL DEFAULT 'USD' CHECK (currency IN ('USD','KHR')),
  status varchar(30) NOT NULL DEFAULT 'OPEN'
    CHECK (status IN ('OPEN','IN_PROGRESS','COMPLETED','CANCELLED')),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (completed_at IS NULL OR started_at IS NULL OR completed_at >= started_at)
);
CREATE TABLE maintenance.fuel_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  bus_id uuid NOT NULL REFERENCES fleet.buses(id) ON DELETE RESTRICT,
  trip_id uuid REFERENCES operations.trips(id) ON DELETE SET NULL,
  fuel_date timestamptz NOT NULL,
  liters numeric(12,3) NOT NULL CHECK (liters > 0),
  price_per_liter numeric(18,4) NOT NULL CHECK (price_per_liter >= 0),
  total_cost numeric(18,2) NOT NULL CHECK (total_cost >= 0),
  currency char(3) NOT NULL DEFAULT 'USD' CHECK (currency IN ('USD','KHR')),
  odometer numeric(14,2) CHECK (odometer >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_maintenance_bus_date ON maintenance.maintenance_orders(bus_id, scheduled_date DESC);
CREATE INDEX idx_fuel_bus_date ON maintenance.fuel_transactions(bus_id, fuel_date DESC);

-- Tracking: monthly range partitioned GPS events.
CREATE TABLE tracking.gps_locations (
  recorded_at timestamptz NOT NULL,
  id bigint GENERATED ALWAYS AS IDENTITY,
  bus_id uuid NOT NULL REFERENCES fleet.buses(id) ON DELETE RESTRICT,
  trip_id uuid REFERENCES operations.trips(id) ON DELETE SET NULL,
  latitude numeric(10,7) NOT NULL CHECK (latitude BETWEEN -90 AND 90),
  longitude numeric(10,7) NOT NULL CHECK (longitude BETWEEN -180 AND 180),
  location geography(point,4326) NOT NULL,
  speed_kmh numeric(8,2) CHECK (speed_kmh IS NULL OR speed_kmh >= 0),
  heading numeric(6,2) CHECK (heading IS NULL OR heading BETWEEN 0 AND 360),
  received_at timestamptz NOT NULL DEFAULT now(),
  source_event_id varchar(150) NOT NULL,
  PRIMARY KEY (recorded_at, id),
  UNIQUE (recorded_at, source_event_id)
) PARTITION BY RANGE (recorded_at);
CREATE TABLE tracking.gps_locations_default PARTITION OF tracking.gps_locations DEFAULT;
CREATE INDEX idx_gps_bus_time ON tracking.gps_locations(bus_id, recorded_at DESC);
CREATE INDEX idx_gps_time ON tracking.gps_locations(recorded_at DESC);
CREATE INDEX idx_gps_location ON tracking.gps_locations USING gist(location);

CREATE TABLE tracking.bus_latest_locations (
  bus_id uuid PRIMARY KEY REFERENCES fleet.buses(id) ON DELETE CASCADE,
  trip_id uuid REFERENCES operations.trips(id) ON DELETE SET NULL,
  latitude numeric(10,7) NOT NULL CHECK (latitude BETWEEN -90 AND 90),
  longitude numeric(10,7) NOT NULL CHECK (longitude BETWEEN -180 AND 180),
  location geography(point,4326) NOT NULL,
  speed_kmh numeric(8,2),
  heading numeric(6,2),
  recorded_at timestamptz NOT NULL,
  received_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_bus_latest_location ON tracking.bus_latest_locations USING gist(location);

-- Audit and integration
CREATE TABLE audit.activity_logs (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id uuid REFERENCES iam.users(id) ON DELETE SET NULL,
  action varchar(100) NOT NULL,
  entity_type varchar(100),
  entity_id uuid,
  old_values jsonb,
  new_values jsonb,
  ip_address inet,
  request_id uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_activity_user_time ON audit.activity_logs(user_id, created_at DESC);
CREATE INDEX idx_activity_entity ON audit.activity_logs(entity_type, entity_id, created_at DESC);

CREATE TABLE integration.outbox_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  aggregate_type varchar(100) NOT NULL,
  aggregate_id uuid NOT NULL,
  event_type varchar(150) NOT NULL,
  payload jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  published_at timestamptz,
  status varchar(20) NOT NULL DEFAULT 'PENDING'
    CHECK (status IN ('PENDING','PUBLISHED','FAILED')),
  retry_count integer NOT NULL DEFAULT 0 CHECK (retry_count >= 0),
  last_error text
);
CREATE INDEX idx_outbox_pending ON integration.outbox_events(created_at)
WHERE status = 'PENDING';

-- Helper function to create monthly GPS partitions.
CREATE OR REPLACE FUNCTION tracking.create_gps_month_partition(p_month date)
RETURNS void LANGUAGE plpgsql AS $$
DECLARE
  v_start date := date_trunc('month', p_month)::date;
  v_end date := (date_trunc('month', p_month) + interval '1 month')::date;
  v_name text := 'gps_locations_' || to_char(v_start, 'YYYYMM');
BEGIN
  EXECUTE format(
    'CREATE TABLE IF NOT EXISTS tracking.%I PARTITION OF tracking.gps_locations
     FOR VALUES FROM (%L) TO (%L)',
    v_name, v_start, v_end
  );
END;
$$;

-- Seed reference roles and permissions.
INSERT INTO iam.roles(role_code, role_name, description) VALUES
('ADMIN','Administrator','Full system administration'),
('OPERATOR','Operations Operator','Trip and booking operations'),
('DRIVER','Driver','Assigned trips and trip status'),
('PASSENGER','Passenger','Own bookings and tickets'),
('MANAGER','Manager','Management reporting'),
('MAINTENANCE','Maintenance','Vehicle maintenance operations')
ON CONFLICT (role_code) DO NOTHING;

INSERT INTO iam.permissions(permission_code, description) VALUES
('USER_MANAGE','Manage users and roles'),
('FLEET_READ','View fleet'),
('FLEET_WRITE','Manage fleet'),
('DRIVER_MANAGE','Manage drivers'),
('ROUTE_MANAGE','Manage routes and stations'),
('TRIP_MANAGE','Manage trips and dispatch'),
('BOOKING_MANAGE','Manage bookings'),
('PAYMENT_MANAGE','Manage payments and refunds'),
('MAINTENANCE_MANAGE','Manage maintenance'),
('GPS_READ','View vehicle tracking'),
('REPORT_READ','View management reports'),
('AUDIT_READ','View audit records')
ON CONFLICT (permission_code) DO NOTHING;

-- Admin receives all permissions; role-specific mappings can be refined later.
INSERT INTO iam.role_permissions(role_id, permission_id)
SELECT r.id, p.id FROM iam.roles r CROSS JOIN iam.permissions p
WHERE r.role_code = 'ADMIN'
ON CONFLICT DO NOTHING;

-- Initial exchange rate: 1 USD = 4,000 KHR.
INSERT INTO finance.exchange_rates
(base_currency, quote_currency, rate, effective_from, source)
VALUES ('USD','KHR',4000.00000000, now(), 'INITIAL_PROJECT_CONFIGURATION')
ON CONFLICT (base_currency, quote_currency, effective_from) DO NOTHING;
