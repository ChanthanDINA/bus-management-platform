-- Reference copy of the ClickHouse warehouse schema. GENERATED from data-engineering/airflow/include/bmp_etl;
-- Airflow applies it automatically (ensure_schema task). Do not edit by hand.
CREATE DATABASE IF NOT EXISTS bmp_analytics;

CREATE TABLE IF NOT EXISTS bmp_analytics.stations (
  id String,
  station_code String,
  station_name String,
  province LowCardinality(String),
  latitude Nullable(Float64),
  longitude Nullable(Float64),
  is_active UInt8,
  updated_at DateTime64(6, 'UTC'),
  _version DateTime64(6, 'UTC'),
  _loaded_at DateTime64(3, 'UTC') DEFAULT now64(3)
) ENGINE = ReplacingMergeTree(_version) ORDER BY id;

ALTER TABLE bmp_analytics.stations ADD COLUMN IF NOT EXISTS station_code String;

ALTER TABLE bmp_analytics.stations ADD COLUMN IF NOT EXISTS station_name String;

ALTER TABLE bmp_analytics.stations ADD COLUMN IF NOT EXISTS province LowCardinality(String);

ALTER TABLE bmp_analytics.stations ADD COLUMN IF NOT EXISTS latitude Nullable(Float64);

ALTER TABLE bmp_analytics.stations ADD COLUMN IF NOT EXISTS longitude Nullable(Float64);

ALTER TABLE bmp_analytics.stations ADD COLUMN IF NOT EXISTS is_active UInt8;

ALTER TABLE bmp_analytics.stations ADD COLUMN IF NOT EXISTS updated_at DateTime64(6, 'UTC');

CREATE TABLE IF NOT EXISTS bmp_analytics.routes (
  id String,
  route_code String,
  route_name String,
  origin_station_id String,
  destination_station_id String,
  distance_km Nullable(Decimal(18, 2)),
  estimated_duration_minutes Nullable(Int64),
  base_fare Decimal(18, 2),
  currency LowCardinality(String),
  status LowCardinality(String),
  updated_at DateTime64(6, 'UTC'),
  _version DateTime64(6, 'UTC'),
  _loaded_at DateTime64(3, 'UTC') DEFAULT now64(3)
) ENGINE = ReplacingMergeTree(_version) ORDER BY id;

ALTER TABLE bmp_analytics.routes ADD COLUMN IF NOT EXISTS route_code String;

ALTER TABLE bmp_analytics.routes ADD COLUMN IF NOT EXISTS route_name String;

ALTER TABLE bmp_analytics.routes ADD COLUMN IF NOT EXISTS origin_station_id String;

ALTER TABLE bmp_analytics.routes ADD COLUMN IF NOT EXISTS destination_station_id String;

ALTER TABLE bmp_analytics.routes ADD COLUMN IF NOT EXISTS distance_km Nullable(Decimal(18, 2));

ALTER TABLE bmp_analytics.routes ADD COLUMN IF NOT EXISTS estimated_duration_minutes Nullable(Int64);

ALTER TABLE bmp_analytics.routes ADD COLUMN IF NOT EXISTS base_fare Decimal(18, 2);

ALTER TABLE bmp_analytics.routes ADD COLUMN IF NOT EXISTS currency LowCardinality(String);

ALTER TABLE bmp_analytics.routes ADD COLUMN IF NOT EXISTS status LowCardinality(String);

ALTER TABLE bmp_analytics.routes ADD COLUMN IF NOT EXISTS updated_at DateTime64(6, 'UTC');

CREATE TABLE IF NOT EXISTS bmp_analytics.route_stops (
  id String,
  route_id String,
  station_id String,
  stop_sequence Int64,
  arrival_offset_minutes Nullable(Int64),
  departure_offset_minutes Nullable(Int64),
  _version DateTime64(6, 'UTC'),
  _loaded_at DateTime64(3, 'UTC') DEFAULT now64(3)
) ENGINE = ReplacingMergeTree(_version) ORDER BY id;

ALTER TABLE bmp_analytics.route_stops ADD COLUMN IF NOT EXISTS route_id String;

ALTER TABLE bmp_analytics.route_stops ADD COLUMN IF NOT EXISTS station_id String;

ALTER TABLE bmp_analytics.route_stops ADD COLUMN IF NOT EXISTS stop_sequence Int64;

ALTER TABLE bmp_analytics.route_stops ADD COLUMN IF NOT EXISTS arrival_offset_minutes Nullable(Int64);

ALTER TABLE bmp_analytics.route_stops ADD COLUMN IF NOT EXISTS departure_offset_minutes Nullable(Int64);

CREATE TABLE IF NOT EXISTS bmp_analytics.bus_types (
  id String,
  type_code LowCardinality(String),
  type_name String,
  default_capacity Int64,
  _version DateTime64(6, 'UTC'),
  _loaded_at DateTime64(3, 'UTC') DEFAULT now64(3)
) ENGINE = ReplacingMergeTree(_version) ORDER BY id;

ALTER TABLE bmp_analytics.bus_types ADD COLUMN IF NOT EXISTS type_code LowCardinality(String);

ALTER TABLE bmp_analytics.bus_types ADD COLUMN IF NOT EXISTS type_name String;

ALTER TABLE bmp_analytics.bus_types ADD COLUMN IF NOT EXISTS default_capacity Int64;

CREATE TABLE IF NOT EXISTS bmp_analytics.buses (
  id String,
  bus_code String,
  registration_number String,
  bus_type_id Nullable(String),
  manufacturer Nullable(String),
  model Nullable(String),
  manufacturing_year Nullable(Int64),
  seating_capacity Int64,
  fuel_type LowCardinality(Nullable(String)),
  current_odometer Decimal(18, 2),
  status LowCardinality(String),
  updated_at DateTime64(6, 'UTC'),
  _version DateTime64(6, 'UTC'),
  _loaded_at DateTime64(3, 'UTC') DEFAULT now64(3)
) ENGINE = ReplacingMergeTree(_version) ORDER BY id;

ALTER TABLE bmp_analytics.buses ADD COLUMN IF NOT EXISTS bus_code String;

ALTER TABLE bmp_analytics.buses ADD COLUMN IF NOT EXISTS registration_number String;

ALTER TABLE bmp_analytics.buses ADD COLUMN IF NOT EXISTS bus_type_id Nullable(String);

ALTER TABLE bmp_analytics.buses ADD COLUMN IF NOT EXISTS manufacturer Nullable(String);

ALTER TABLE bmp_analytics.buses ADD COLUMN IF NOT EXISTS model Nullable(String);

ALTER TABLE bmp_analytics.buses ADD COLUMN IF NOT EXISTS manufacturing_year Nullable(Int64);

ALTER TABLE bmp_analytics.buses ADD COLUMN IF NOT EXISTS seating_capacity Int64;

ALTER TABLE bmp_analytics.buses ADD COLUMN IF NOT EXISTS fuel_type LowCardinality(Nullable(String));

ALTER TABLE bmp_analytics.buses ADD COLUMN IF NOT EXISTS current_odometer Decimal(18, 2);

ALTER TABLE bmp_analytics.buses ADD COLUMN IF NOT EXISTS status LowCardinality(String);

ALTER TABLE bmp_analytics.buses ADD COLUMN IF NOT EXISTS updated_at DateTime64(6, 'UTC');

CREATE TABLE IF NOT EXISTS bmp_analytics.drivers (
  id String,
  employee_number String,
  license_expiry Nullable(Date),
  employment_status LowCardinality(String),
  hire_date Nullable(Date),
  updated_at DateTime64(6, 'UTC'),
  _version DateTime64(6, 'UTC'),
  _loaded_at DateTime64(3, 'UTC') DEFAULT now64(3)
) ENGINE = ReplacingMergeTree(_version) ORDER BY id;

ALTER TABLE bmp_analytics.drivers ADD COLUMN IF NOT EXISTS employee_number String;

ALTER TABLE bmp_analytics.drivers ADD COLUMN IF NOT EXISTS license_expiry Nullable(Date);

ALTER TABLE bmp_analytics.drivers ADD COLUMN IF NOT EXISTS employment_status LowCardinality(String);

ALTER TABLE bmp_analytics.drivers ADD COLUMN IF NOT EXISTS hire_date Nullable(Date);

ALTER TABLE bmp_analytics.drivers ADD COLUMN IF NOT EXISTS updated_at DateTime64(6, 'UTC');

CREATE TABLE IF NOT EXISTS bmp_analytics.driver_attendance (
  id String,
  driver_id String,
  work_date Date,
  check_in_at Nullable(DateTime64(6, 'UTC')),
  check_out_at Nullable(DateTime64(6, 'UTC')),
  status LowCardinality(String),
  updated_at DateTime64(6, 'UTC'),
  _version DateTime64(6, 'UTC'),
  _loaded_at DateTime64(3, 'UTC') DEFAULT now64(3)
) ENGINE = ReplacingMergeTree(_version) ORDER BY id;

ALTER TABLE bmp_analytics.driver_attendance ADD COLUMN IF NOT EXISTS driver_id String;

ALTER TABLE bmp_analytics.driver_attendance ADD COLUMN IF NOT EXISTS work_date Date;

ALTER TABLE bmp_analytics.driver_attendance ADD COLUMN IF NOT EXISTS check_in_at Nullable(DateTime64(6, 'UTC'));

ALTER TABLE bmp_analytics.driver_attendance ADD COLUMN IF NOT EXISTS check_out_at Nullable(DateTime64(6, 'UTC'));

ALTER TABLE bmp_analytics.driver_attendance ADD COLUMN IF NOT EXISTS status LowCardinality(String);

ALTER TABLE bmp_analytics.driver_attendance ADD COLUMN IF NOT EXISTS updated_at DateTime64(6, 'UTC');

CREATE TABLE IF NOT EXISTS bmp_analytics.trips (
  id String,
  trip_number String,
  route_id String,
  bus_id String,
  departure_at DateTime64(6, 'UTC'),
  expected_arrival_at DateTime64(6, 'UTC'),
  actual_departure_at Nullable(DateTime64(6, 'UTC')),
  actual_arrival_at Nullable(DateTime64(6, 'UTC')),
  trip_status LowCardinality(String),
  created_at DateTime64(6, 'UTC'),
  updated_at DateTime64(6, 'UTC'),
  _version DateTime64(6, 'UTC'),
  _loaded_at DateTime64(3, 'UTC') DEFAULT now64(3)
) ENGINE = ReplacingMergeTree(_version) ORDER BY id;

ALTER TABLE bmp_analytics.trips ADD COLUMN IF NOT EXISTS trip_number String;

ALTER TABLE bmp_analytics.trips ADD COLUMN IF NOT EXISTS route_id String;

ALTER TABLE bmp_analytics.trips ADD COLUMN IF NOT EXISTS bus_id String;

ALTER TABLE bmp_analytics.trips ADD COLUMN IF NOT EXISTS departure_at DateTime64(6, 'UTC');

ALTER TABLE bmp_analytics.trips ADD COLUMN IF NOT EXISTS expected_arrival_at DateTime64(6, 'UTC');

ALTER TABLE bmp_analytics.trips ADD COLUMN IF NOT EXISTS actual_departure_at Nullable(DateTime64(6, 'UTC'));

ALTER TABLE bmp_analytics.trips ADD COLUMN IF NOT EXISTS actual_arrival_at Nullable(DateTime64(6, 'UTC'));

ALTER TABLE bmp_analytics.trips ADD COLUMN IF NOT EXISTS trip_status LowCardinality(String);

ALTER TABLE bmp_analytics.trips ADD COLUMN IF NOT EXISTS created_at DateTime64(6, 'UTC');

ALTER TABLE bmp_analytics.trips ADD COLUMN IF NOT EXISTS updated_at DateTime64(6, 'UTC');

CREATE TABLE IF NOT EXISTS bmp_analytics.trip_drivers (
  id String,
  trip_id String,
  driver_id String,
  assignment_role LowCardinality(String),
  updated_at DateTime64(6, 'UTC'),
  _version DateTime64(6, 'UTC'),
  _loaded_at DateTime64(3, 'UTC') DEFAULT now64(3)
) ENGINE = ReplacingMergeTree(_version) ORDER BY id;

ALTER TABLE bmp_analytics.trip_drivers ADD COLUMN IF NOT EXISTS trip_id String;

ALTER TABLE bmp_analytics.trip_drivers ADD COLUMN IF NOT EXISTS driver_id String;

ALTER TABLE bmp_analytics.trip_drivers ADD COLUMN IF NOT EXISTS assignment_role LowCardinality(String);

ALTER TABLE bmp_analytics.trip_drivers ADD COLUMN IF NOT EXISTS updated_at DateTime64(6, 'UTC');

CREATE TABLE IF NOT EXISTS bmp_analytics.trip_incidents (
  id String,
  trip_id String,
  incident_type LowCardinality(String),
  delay_minutes Int64,
  reported_at DateTime64(6, 'UTC'),
  updated_at DateTime64(6, 'UTC'),
  _version DateTime64(6, 'UTC'),
  _loaded_at DateTime64(3, 'UTC') DEFAULT now64(3)
) ENGINE = ReplacingMergeTree(_version) ORDER BY id;

ALTER TABLE bmp_analytics.trip_incidents ADD COLUMN IF NOT EXISTS trip_id String;

ALTER TABLE bmp_analytics.trip_incidents ADD COLUMN IF NOT EXISTS incident_type LowCardinality(String);

ALTER TABLE bmp_analytics.trip_incidents ADD COLUMN IF NOT EXISTS delay_minutes Int64;

ALTER TABLE bmp_analytics.trip_incidents ADD COLUMN IF NOT EXISTS reported_at DateTime64(6, 'UTC');

ALTER TABLE bmp_analytics.trip_incidents ADD COLUMN IF NOT EXISTS updated_at DateTime64(6, 'UTC');

CREATE TABLE IF NOT EXISTS bmp_analytics.bookings (
  id String,
  booking_number String,
  passenger_id String,
  trip_id String,
  booking_status LowCardinality(String),
  booking_channel LowCardinality(String),
  total_amount Decimal(18, 2),
  currency LowCardinality(String),
  created_at DateTime64(6, 'UTC'),
  updated_at DateTime64(6, 'UTC'),
  _version DateTime64(6, 'UTC'),
  _loaded_at DateTime64(3, 'UTC') DEFAULT now64(3)
) ENGINE = ReplacingMergeTree(_version) ORDER BY id;

ALTER TABLE bmp_analytics.bookings ADD COLUMN IF NOT EXISTS booking_number String;

ALTER TABLE bmp_analytics.bookings ADD COLUMN IF NOT EXISTS passenger_id String;

ALTER TABLE bmp_analytics.bookings ADD COLUMN IF NOT EXISTS trip_id String;

ALTER TABLE bmp_analytics.bookings ADD COLUMN IF NOT EXISTS booking_status LowCardinality(String);

ALTER TABLE bmp_analytics.bookings ADD COLUMN IF NOT EXISTS booking_channel LowCardinality(String);

ALTER TABLE bmp_analytics.bookings ADD COLUMN IF NOT EXISTS total_amount Decimal(18, 2);

ALTER TABLE bmp_analytics.bookings ADD COLUMN IF NOT EXISTS currency LowCardinality(String);

ALTER TABLE bmp_analytics.bookings ADD COLUMN IF NOT EXISTS created_at DateTime64(6, 'UTC');

ALTER TABLE bmp_analytics.bookings ADD COLUMN IF NOT EXISTS updated_at DateTime64(6, 'UTC');

CREATE TABLE IF NOT EXISTS bmp_analytics.booking_seats (
  id String,
  booking_id String,
  trip_id String,
  bus_id String,
  seat_id String,
  fare_amount Decimal(18, 2),
  seat_status LowCardinality(String),
  created_at DateTime64(6, 'UTC'),
  updated_at DateTime64(6, 'UTC'),
  _version DateTime64(6, 'UTC'),
  _loaded_at DateTime64(3, 'UTC') DEFAULT now64(3)
) ENGINE = ReplacingMergeTree(_version) ORDER BY id;

ALTER TABLE bmp_analytics.booking_seats ADD COLUMN IF NOT EXISTS booking_id String;

ALTER TABLE bmp_analytics.booking_seats ADD COLUMN IF NOT EXISTS trip_id String;

ALTER TABLE bmp_analytics.booking_seats ADD COLUMN IF NOT EXISTS bus_id String;

ALTER TABLE bmp_analytics.booking_seats ADD COLUMN IF NOT EXISTS seat_id String;

ALTER TABLE bmp_analytics.booking_seats ADD COLUMN IF NOT EXISTS fare_amount Decimal(18, 2);

ALTER TABLE bmp_analytics.booking_seats ADD COLUMN IF NOT EXISTS seat_status LowCardinality(String);

ALTER TABLE bmp_analytics.booking_seats ADD COLUMN IF NOT EXISTS created_at DateTime64(6, 'UTC');

ALTER TABLE bmp_analytics.booking_seats ADD COLUMN IF NOT EXISTS updated_at DateTime64(6, 'UTC');

CREATE TABLE IF NOT EXISTS bmp_analytics.tickets (
  id String,
  booking_seat_id String,
  ticket_status LowCardinality(String),
  issued_at DateTime64(6, 'UTC'),
  checked_in_at Nullable(DateTime64(6, 'UTC')),
  updated_at DateTime64(6, 'UTC'),
  _version DateTime64(6, 'UTC'),
  _loaded_at DateTime64(3, 'UTC') DEFAULT now64(3)
) ENGINE = ReplacingMergeTree(_version) ORDER BY id;

ALTER TABLE bmp_analytics.tickets ADD COLUMN IF NOT EXISTS booking_seat_id String;

ALTER TABLE bmp_analytics.tickets ADD COLUMN IF NOT EXISTS ticket_status LowCardinality(String);

ALTER TABLE bmp_analytics.tickets ADD COLUMN IF NOT EXISTS issued_at DateTime64(6, 'UTC');

ALTER TABLE bmp_analytics.tickets ADD COLUMN IF NOT EXISTS checked_in_at Nullable(DateTime64(6, 'UTC'));

ALTER TABLE bmp_analytics.tickets ADD COLUMN IF NOT EXISTS updated_at DateTime64(6, 'UTC');

CREATE TABLE IF NOT EXISTS bmp_analytics.payments (
  id String,
  booking_id String,
  amount Decimal(18, 2),
  currency LowCardinality(String),
  payment_method LowCardinality(String),
  payment_status LowCardinality(String),
  paid_at Nullable(DateTime64(6, 'UTC')),
  created_at DateTime64(6, 'UTC'),
  updated_at DateTime64(6, 'UTC'),
  _version DateTime64(6, 'UTC'),
  _loaded_at DateTime64(3, 'UTC') DEFAULT now64(3)
) ENGINE = ReplacingMergeTree(_version) ORDER BY id;

ALTER TABLE bmp_analytics.payments ADD COLUMN IF NOT EXISTS booking_id String;

ALTER TABLE bmp_analytics.payments ADD COLUMN IF NOT EXISTS amount Decimal(18, 2);

ALTER TABLE bmp_analytics.payments ADD COLUMN IF NOT EXISTS currency LowCardinality(String);

ALTER TABLE bmp_analytics.payments ADD COLUMN IF NOT EXISTS payment_method LowCardinality(String);

ALTER TABLE bmp_analytics.payments ADD COLUMN IF NOT EXISTS payment_status LowCardinality(String);

ALTER TABLE bmp_analytics.payments ADD COLUMN IF NOT EXISTS paid_at Nullable(DateTime64(6, 'UTC'));

ALTER TABLE bmp_analytics.payments ADD COLUMN IF NOT EXISTS created_at DateTime64(6, 'UTC');

ALTER TABLE bmp_analytics.payments ADD COLUMN IF NOT EXISTS updated_at DateTime64(6, 'UTC');

CREATE TABLE IF NOT EXISTS bmp_analytics.refunds (
  id String,
  payment_id String,
  amount Decimal(18, 2),
  currency LowCardinality(String),
  refund_status LowCardinality(String),
  refunded_at Nullable(DateTime64(6, 'UTC')),
  created_at DateTime64(6, 'UTC'),
  updated_at DateTime64(6, 'UTC'),
  _version DateTime64(6, 'UTC'),
  _loaded_at DateTime64(3, 'UTC') DEFAULT now64(3)
) ENGINE = ReplacingMergeTree(_version) ORDER BY id;

ALTER TABLE bmp_analytics.refunds ADD COLUMN IF NOT EXISTS payment_id String;

ALTER TABLE bmp_analytics.refunds ADD COLUMN IF NOT EXISTS amount Decimal(18, 2);

ALTER TABLE bmp_analytics.refunds ADD COLUMN IF NOT EXISTS currency LowCardinality(String);

ALTER TABLE bmp_analytics.refunds ADD COLUMN IF NOT EXISTS refund_status LowCardinality(String);

ALTER TABLE bmp_analytics.refunds ADD COLUMN IF NOT EXISTS refunded_at Nullable(DateTime64(6, 'UTC'));

ALTER TABLE bmp_analytics.refunds ADD COLUMN IF NOT EXISTS created_at DateTime64(6, 'UTC');

ALTER TABLE bmp_analytics.refunds ADD COLUMN IF NOT EXISTS updated_at DateTime64(6, 'UTC');

CREATE TABLE IF NOT EXISTS bmp_analytics.expense_categories (
  id String,
  category_code LowCardinality(String),
  category_name String,
  _version DateTime64(6, 'UTC'),
  _loaded_at DateTime64(3, 'UTC') DEFAULT now64(3)
) ENGINE = ReplacingMergeTree(_version) ORDER BY id;

ALTER TABLE bmp_analytics.expense_categories ADD COLUMN IF NOT EXISTS category_code LowCardinality(String);

ALTER TABLE bmp_analytics.expense_categories ADD COLUMN IF NOT EXISTS category_name String;

CREATE TABLE IF NOT EXISTS bmp_analytics.expenses (
  id String,
  expense_reference String,
  category_id String,
  bus_id Nullable(String),
  trip_id Nullable(String),
  driver_id Nullable(String),
  amount Decimal(18, 2),
  currency LowCardinality(String),
  expense_date Date,
  updated_at DateTime64(6, 'UTC'),
  _version DateTime64(6, 'UTC'),
  _loaded_at DateTime64(3, 'UTC') DEFAULT now64(3)
) ENGINE = ReplacingMergeTree(_version) ORDER BY id;

ALTER TABLE bmp_analytics.expenses ADD COLUMN IF NOT EXISTS expense_reference String;

ALTER TABLE bmp_analytics.expenses ADD COLUMN IF NOT EXISTS category_id String;

ALTER TABLE bmp_analytics.expenses ADD COLUMN IF NOT EXISTS bus_id Nullable(String);

ALTER TABLE bmp_analytics.expenses ADD COLUMN IF NOT EXISTS trip_id Nullable(String);

ALTER TABLE bmp_analytics.expenses ADD COLUMN IF NOT EXISTS driver_id Nullable(String);

ALTER TABLE bmp_analytics.expenses ADD COLUMN IF NOT EXISTS amount Decimal(18, 2);

ALTER TABLE bmp_analytics.expenses ADD COLUMN IF NOT EXISTS currency LowCardinality(String);

ALTER TABLE bmp_analytics.expenses ADD COLUMN IF NOT EXISTS expense_date Date;

ALTER TABLE bmp_analytics.expenses ADD COLUMN IF NOT EXISTS updated_at DateTime64(6, 'UTC');

CREATE TABLE IF NOT EXISTS bmp_analytics.fuel_transactions (
  id String,
  bus_id String,
  trip_id Nullable(String),
  fuel_date DateTime64(6, 'UTC'),
  liters Decimal(18, 3),
  price_per_liter Decimal(18, 4),
  total_cost Decimal(18, 2),
  currency LowCardinality(String),
  odometer Nullable(Decimal(18, 2)),
  updated_at DateTime64(6, 'UTC'),
  _version DateTime64(6, 'UTC'),
  _loaded_at DateTime64(3, 'UTC') DEFAULT now64(3)
) ENGINE = ReplacingMergeTree(_version) ORDER BY id;

ALTER TABLE bmp_analytics.fuel_transactions ADD COLUMN IF NOT EXISTS bus_id String;

ALTER TABLE bmp_analytics.fuel_transactions ADD COLUMN IF NOT EXISTS trip_id Nullable(String);

ALTER TABLE bmp_analytics.fuel_transactions ADD COLUMN IF NOT EXISTS fuel_date DateTime64(6, 'UTC');

ALTER TABLE bmp_analytics.fuel_transactions ADD COLUMN IF NOT EXISTS liters Decimal(18, 3);

ALTER TABLE bmp_analytics.fuel_transactions ADD COLUMN IF NOT EXISTS price_per_liter Decimal(18, 4);

ALTER TABLE bmp_analytics.fuel_transactions ADD COLUMN IF NOT EXISTS total_cost Decimal(18, 2);

ALTER TABLE bmp_analytics.fuel_transactions ADD COLUMN IF NOT EXISTS currency LowCardinality(String);

ALTER TABLE bmp_analytics.fuel_transactions ADD COLUMN IF NOT EXISTS odometer Nullable(Decimal(18, 2));

ALTER TABLE bmp_analytics.fuel_transactions ADD COLUMN IF NOT EXISTS updated_at DateTime64(6, 'UTC');

CREATE TABLE IF NOT EXISTS bmp_analytics.maintenance_orders (
  id String,
  maintenance_number String,
  bus_id String,
  maintenance_type LowCardinality(String),
  scheduled_date Nullable(Date),
  started_at Nullable(DateTime64(6, 'UTC')),
  completed_at Nullable(DateTime64(6, 'UTC')),
  odometer Nullable(Decimal(18, 2)),
  maintenance_cost Decimal(18, 2),
  currency LowCardinality(String),
  status LowCardinality(String),
  updated_at DateTime64(6, 'UTC'),
  _version DateTime64(6, 'UTC'),
  _loaded_at DateTime64(3, 'UTC') DEFAULT now64(3)
) ENGINE = ReplacingMergeTree(_version) ORDER BY id;

ALTER TABLE bmp_analytics.maintenance_orders ADD COLUMN IF NOT EXISTS maintenance_number String;

ALTER TABLE bmp_analytics.maintenance_orders ADD COLUMN IF NOT EXISTS bus_id String;

ALTER TABLE bmp_analytics.maintenance_orders ADD COLUMN IF NOT EXISTS maintenance_type LowCardinality(String);

ALTER TABLE bmp_analytics.maintenance_orders ADD COLUMN IF NOT EXISTS scheduled_date Nullable(Date);

ALTER TABLE bmp_analytics.maintenance_orders ADD COLUMN IF NOT EXISTS started_at Nullable(DateTime64(6, 'UTC'));

ALTER TABLE bmp_analytics.maintenance_orders ADD COLUMN IF NOT EXISTS completed_at Nullable(DateTime64(6, 'UTC'));

ALTER TABLE bmp_analytics.maintenance_orders ADD COLUMN IF NOT EXISTS odometer Nullable(Decimal(18, 2));

ALTER TABLE bmp_analytics.maintenance_orders ADD COLUMN IF NOT EXISTS maintenance_cost Decimal(18, 2);

ALTER TABLE bmp_analytics.maintenance_orders ADD COLUMN IF NOT EXISTS currency LowCardinality(String);

ALTER TABLE bmp_analytics.maintenance_orders ADD COLUMN IF NOT EXISTS status LowCardinality(String);

ALTER TABLE bmp_analytics.maintenance_orders ADD COLUMN IF NOT EXISTS updated_at DateTime64(6, 'UTC');

CREATE TABLE IF NOT EXISTS bmp_analytics.spare_parts (
  id String,
  part_number String,
  part_name String,
  category LowCardinality(String),
  stock_quantity Int64,
  reorder_level Int64,
  unit_cost Decimal(18, 2),
  currency LowCardinality(String),
  _version DateTime64(6, 'UTC'),
  _loaded_at DateTime64(3, 'UTC') DEFAULT now64(3)
) ENGINE = ReplacingMergeTree(_version) ORDER BY id;

ALTER TABLE bmp_analytics.spare_parts ADD COLUMN IF NOT EXISTS part_number String;

ALTER TABLE bmp_analytics.spare_parts ADD COLUMN IF NOT EXISTS part_name String;

ALTER TABLE bmp_analytics.spare_parts ADD COLUMN IF NOT EXISTS category LowCardinality(String);

ALTER TABLE bmp_analytics.spare_parts ADD COLUMN IF NOT EXISTS stock_quantity Int64;

ALTER TABLE bmp_analytics.spare_parts ADD COLUMN IF NOT EXISTS reorder_level Int64;

ALTER TABLE bmp_analytics.spare_parts ADD COLUMN IF NOT EXISTS unit_cost Decimal(18, 2);

ALTER TABLE bmp_analytics.spare_parts ADD COLUMN IF NOT EXISTS currency LowCardinality(String);

CREATE TABLE IF NOT EXISTS bmp_analytics.part_usages (
  id String,
  maintenance_order_id String,
  spare_part_id String,
  quantity Int64,
  unit_cost Decimal(18, 2),
  _version DateTime64(6, 'UTC'),
  _loaded_at DateTime64(3, 'UTC') DEFAULT now64(3)
) ENGINE = ReplacingMergeTree(_version) ORDER BY id;

ALTER TABLE bmp_analytics.part_usages ADD COLUMN IF NOT EXISTS maintenance_order_id String;

ALTER TABLE bmp_analytics.part_usages ADD COLUMN IF NOT EXISTS spare_part_id String;

ALTER TABLE bmp_analytics.part_usages ADD COLUMN IF NOT EXISTS quantity Int64;

ALTER TABLE bmp_analytics.part_usages ADD COLUMN IF NOT EXISTS unit_cost Decimal(18, 2);

CREATE TABLE IF NOT EXISTS bmp_analytics.inspections (
  id String,
  bus_id String,
  inspection_date Date,
  inspection_type LowCardinality(String),
  result LowCardinality(String),
  odometer Nullable(Decimal(18, 2)),
  next_due_date Nullable(Date),
  updated_at DateTime64(6, 'UTC'),
  _version DateTime64(6, 'UTC'),
  _loaded_at DateTime64(3, 'UTC') DEFAULT now64(3)
) ENGINE = ReplacingMergeTree(_version) ORDER BY id;

ALTER TABLE bmp_analytics.inspections ADD COLUMN IF NOT EXISTS bus_id String;

ALTER TABLE bmp_analytics.inspections ADD COLUMN IF NOT EXISTS inspection_date Date;

ALTER TABLE bmp_analytics.inspections ADD COLUMN IF NOT EXISTS inspection_type LowCardinality(String);

ALTER TABLE bmp_analytics.inspections ADD COLUMN IF NOT EXISTS result LowCardinality(String);

ALTER TABLE bmp_analytics.inspections ADD COLUMN IF NOT EXISTS odometer Nullable(Decimal(18, 2));

ALTER TABLE bmp_analytics.inspections ADD COLUMN IF NOT EXISTS next_due_date Nullable(Date);

ALTER TABLE bmp_analytics.inspections ADD COLUMN IF NOT EXISTS updated_at DateTime64(6, 'UTC');

CREATE TABLE IF NOT EXISTS bmp_analytics.gps_locations (
  id Int64,
  recorded_at DateTime64(6, 'UTC'),
  bus_id String,
  trip_id Nullable(String),
  latitude Nullable(Float64),
  longitude Nullable(Float64),
  speed_kmh Nullable(Float64),
  heading Nullable(Float64),
  _version DateTime64(6, 'UTC'),
  _loaded_at DateTime64(3, 'UTC') DEFAULT now64(3)
) ENGINE = ReplacingMergeTree(_version) ORDER BY id;

ALTER TABLE bmp_analytics.gps_locations ADD COLUMN IF NOT EXISTS recorded_at DateTime64(6, 'UTC');

ALTER TABLE bmp_analytics.gps_locations ADD COLUMN IF NOT EXISTS bus_id String;

ALTER TABLE bmp_analytics.gps_locations ADD COLUMN IF NOT EXISTS trip_id Nullable(String);

ALTER TABLE bmp_analytics.gps_locations ADD COLUMN IF NOT EXISTS latitude Nullable(Float64);

ALTER TABLE bmp_analytics.gps_locations ADD COLUMN IF NOT EXISTS longitude Nullable(Float64);

ALTER TABLE bmp_analytics.gps_locations ADD COLUMN IF NOT EXISTS speed_kmh Nullable(Float64);

ALTER TABLE bmp_analytics.gps_locations ADD COLUMN IF NOT EXISTS heading Nullable(Float64);

CREATE OR REPLACE VIEW bmp_analytics.v_trip_facts AS
SELECT t.id AS trip_id, t.trip_number, toDate(t.departure_at, 'Asia/Phnom_Penh') AS service_date,
       t.departure_at, t.trip_status, t.route_id, r.route_code, r.route_name, r.distance_km,
       t.bus_id, b.bus_code, b.seating_capacity,
       dateDiff('minute', t.departure_at, t.actual_departure_at) AS departure_delay_min,
       s.seats_sold, p.gross_revenue, p.refunds, p.gross_revenue - p.refunds AS net_revenue,
       f.fuel_cost, f.liters
FROM (SELECT * FROM bmp_analytics.trips FINAL) AS t
LEFT JOIN (SELECT * FROM bmp_analytics.routes FINAL) AS r ON r.id = t.route_id
LEFT JOIN (SELECT * FROM bmp_analytics.buses FINAL) AS b ON b.id = t.bus_id
LEFT JOIN (SELECT trip_id, countIf(seat_status IN ('CONFIRMED', 'HELD')) AS seats_sold
           FROM bmp_analytics.booking_seats FINAL GROUP BY trip_id) AS s ON s.trip_id = t.id
LEFT JOIN (SELECT bk.trip_id AS trip_id, sum(pay.amount) AS gross_revenue, sum(rf.refunded) AS refunds
           FROM (SELECT * FROM bmp_analytics.payments FINAL WHERE payment_status != 'FAILED') AS pay
           JOIN (SELECT id, trip_id FROM bmp_analytics.bookings FINAL) AS bk ON bk.id = pay.booking_id
           LEFT JOIN (SELECT payment_id, sum(amount) AS refunded FROM bmp_analytics.refunds FINAL
                      WHERE refund_status = 'SUCCESS' GROUP BY payment_id) AS rf ON rf.payment_id = pay.id
           GROUP BY bk.trip_id) AS p ON p.trip_id = t.id
LEFT JOIN (SELECT trip_id, sum(total_cost) AS fuel_cost, sum(liters) AS liters
           FROM bmp_analytics.fuel_transactions FINAL WHERE trip_id IS NOT NULL GROUP BY trip_id) AS f ON f.trip_id = t.id
SETTINGS join_use_nulls = 0;

CREATE OR REPLACE VIEW bmp_analytics.v_route_performance_30d AS
SELECT route_code, route_name,
       countIf(trip_status = 'COMPLETED') AS completed_trips,
       countIf(trip_status = 'CANCELLED') AS cancelled_trips,
       sum(s_sold) AS seats_sold,
       round(100 * sum(s_sold) / nullIf(sumIf(seating_capacity, trip_status != 'CANCELLED'), 0), 1) AS load_factor_pct,
       round(100 * countIf(trip_status = 'COMPLETED' AND departure_delay_min <= 10) / nullIf(countIf(trip_status = 'COMPLETED'), 0), 1) AS on_time_pct,
       sum(s_net) AS net_revenue, sum(s_fuel) AS fuel_cost, sum(s_net) - sum(s_fuel) AS contribution,
       round(sum(s_net) / nullIf(sumIf(distance_km, trip_status = 'COMPLETED'), 0), 3) AS revenue_per_km
FROM (SELECT *, seats_sold AS s_sold, net_revenue AS s_net, fuel_cost AS s_fuel FROM bmp_analytics.v_trip_facts)
WHERE departure_at >= now() - INTERVAL 30 DAY AND departure_at <= now()
GROUP BY route_code, route_name
ORDER BY net_revenue DESC;

CREATE OR REPLACE VIEW bmp_analytics.v_revenue_daily AS
SELECT toDate(p.paid_at, 'Asia/Phnom_Penh') AS day, p.payment_method,
       count() AS payments, sum(p.amount) AS gross, sum(rf.refunded) AS refunds, sum(p.amount) - sum(rf.refunded) AS net
FROM (SELECT * FROM bmp_analytics.payments FINAL WHERE paid_at IS NOT NULL AND payment_status != 'FAILED') AS p
LEFT JOIN (SELECT payment_id, sum(amount) AS refunded FROM bmp_analytics.refunds FINAL WHERE refund_status = 'SUCCESS' GROUP BY payment_id) AS rf
  ON rf.payment_id = p.id
GROUP BY day, p.payment_method
ORDER BY day DESC, gross DESC
SETTINGS join_use_nulls = 0;

CREATE OR REPLACE VIEW bmp_analytics.v_booking_funnel_daily AS
SELECT toDate(created_at, 'Asia/Phnom_Penh') AS day, booking_channel,
       count() AS bookings,
       countIf(booking_status IN ('CONFIRMED', 'COMPLETED')) AS confirmed,
       countIf(booking_status = 'PENDING') AS pending,
       countIf(booking_status = 'CANCELLED') AS cancelled,
       countIf(booking_status = 'EXPIRED') AS expired,
       round(100 * confirmed / bookings, 1) AS conversion_pct
FROM bmp_analytics.bookings FINAL
GROUP BY day, booking_channel
ORDER BY day DESC, bookings DESC;

CREATE OR REPLACE VIEW bmp_analytics.v_fleet_fuel AS
SELECT b.bus_code, count() AS refuels, sum(f.liters) AS liters, sum(f.total_cost) AS fuel_cost,
       round(sum(f.liters) / nullIf(sum(t.distance_km), 0) * 100, 1) AS l_per_100km
FROM (SELECT * FROM bmp_analytics.fuel_transactions FINAL) AS f
JOIN (SELECT id, bus_code FROM bmp_analytics.buses FINAL) AS b ON b.id = f.bus_id
LEFT JOIN (SELECT trip_id, distance_km FROM bmp_analytics.v_trip_facts) AS t ON t.trip_id = f.trip_id
GROUP BY b.bus_code
ORDER BY b.bus_code
SETTINGS join_use_nulls = 0;

CREATE OR REPLACE VIEW bmp_analytics.v_maintenance_cost_by_bus AS
SELECT b.bus_code, count() AS orders,
       sum(mo.maintenance_cost) AS service_cost, sum(pc.parts_cost) AS parts_cost,
       sum(mo.maintenance_cost) + sum(pc.parts_cost) AS total_cost
FROM (SELECT * FROM bmp_analytics.maintenance_orders FINAL WHERE status = 'COMPLETED') AS mo
JOIN (SELECT id, bus_code FROM bmp_analytics.buses FINAL) AS b ON b.id = mo.bus_id
LEFT JOIN (SELECT maintenance_order_id, sum(quantity * unit_cost) AS parts_cost FROM bmp_analytics.part_usages FINAL
           GROUP BY maintenance_order_id) AS pc ON pc.maintenance_order_id = mo.id
GROUP BY b.bus_code
ORDER BY total_cost DESC
SETTINGS join_use_nulls = 0;

CREATE TABLE IF NOT EXISTS bmp_analytics.trip_daily (
  service_date Date, route_id String, route_code String, route_name String,
  trip_count UInt64, completed_trips UInt64, cancelled_trips UInt64, seats_offered UInt64, passengers UInt64,
  load_factor_pct Nullable(Float64), gross_revenue Decimal(18, 2), refunds Decimal(18, 2), net_revenue Decimal(18, 2),
  fuel_cost Decimal(18, 2), refreshed_at DateTime DEFAULT now()
) ENGINE = MergeTree ORDER BY (service_date, route_id);

CREATE OR REPLACE VIEW bmp_analytics.v_load_freshness AS
SELECT *, dateDiff('minute', last_loaded_at, now64(3, 'UTC')) AS minutes_since_load FROM (
  SELECT 'stations' AS table_name, 'full' AS load_mode, count() AS row_versions, max(_loaded_at) AS last_loaded_at FROM bmp_analytics.stations
  UNION ALL
  SELECT 'routes' AS table_name, 'incremental' AS load_mode, count() AS row_versions, max(_loaded_at) AS last_loaded_at FROM bmp_analytics.routes
  UNION ALL
  SELECT 'route_stops' AS table_name, 'full' AS load_mode, count() AS row_versions, max(_loaded_at) AS last_loaded_at FROM bmp_analytics.route_stops
  UNION ALL
  SELECT 'bus_types' AS table_name, 'full' AS load_mode, count() AS row_versions, max(_loaded_at) AS last_loaded_at FROM bmp_analytics.bus_types
  UNION ALL
  SELECT 'buses' AS table_name, 'incremental' AS load_mode, count() AS row_versions, max(_loaded_at) AS last_loaded_at FROM bmp_analytics.buses
  UNION ALL
  SELECT 'drivers' AS table_name, 'incremental' AS load_mode, count() AS row_versions, max(_loaded_at) AS last_loaded_at FROM bmp_analytics.drivers
  UNION ALL
  SELECT 'driver_attendance' AS table_name, 'incremental' AS load_mode, count() AS row_versions, max(_loaded_at) AS last_loaded_at FROM bmp_analytics.driver_attendance
  UNION ALL
  SELECT 'trips' AS table_name, 'incremental' AS load_mode, count() AS row_versions, max(_loaded_at) AS last_loaded_at FROM bmp_analytics.trips
  UNION ALL
  SELECT 'trip_drivers' AS table_name, 'incremental' AS load_mode, count() AS row_versions, max(_loaded_at) AS last_loaded_at FROM bmp_analytics.trip_drivers
  UNION ALL
  SELECT 'trip_incidents' AS table_name, 'incremental' AS load_mode, count() AS row_versions, max(_loaded_at) AS last_loaded_at FROM bmp_analytics.trip_incidents
  UNION ALL
  SELECT 'bookings' AS table_name, 'incremental' AS load_mode, count() AS row_versions, max(_loaded_at) AS last_loaded_at FROM bmp_analytics.bookings
  UNION ALL
  SELECT 'booking_seats' AS table_name, 'incremental' AS load_mode, count() AS row_versions, max(_loaded_at) AS last_loaded_at FROM bmp_analytics.booking_seats
  UNION ALL
  SELECT 'tickets' AS table_name, 'incremental' AS load_mode, count() AS row_versions, max(_loaded_at) AS last_loaded_at FROM bmp_analytics.tickets
  UNION ALL
  SELECT 'payments' AS table_name, 'incremental' AS load_mode, count() AS row_versions, max(_loaded_at) AS last_loaded_at FROM bmp_analytics.payments
  UNION ALL
  SELECT 'refunds' AS table_name, 'incremental' AS load_mode, count() AS row_versions, max(_loaded_at) AS last_loaded_at FROM bmp_analytics.refunds
  UNION ALL
  SELECT 'expense_categories' AS table_name, 'full' AS load_mode, count() AS row_versions, max(_loaded_at) AS last_loaded_at FROM bmp_analytics.expense_categories
  UNION ALL
  SELECT 'expenses' AS table_name, 'incremental' AS load_mode, count() AS row_versions, max(_loaded_at) AS last_loaded_at FROM bmp_analytics.expenses
  UNION ALL
  SELECT 'fuel_transactions' AS table_name, 'incremental' AS load_mode, count() AS row_versions, max(_loaded_at) AS last_loaded_at FROM bmp_analytics.fuel_transactions
  UNION ALL
  SELECT 'maintenance_orders' AS table_name, 'incremental' AS load_mode, count() AS row_versions, max(_loaded_at) AS last_loaded_at FROM bmp_analytics.maintenance_orders
  UNION ALL
  SELECT 'spare_parts' AS table_name, 'full' AS load_mode, count() AS row_versions, max(_loaded_at) AS last_loaded_at FROM bmp_analytics.spare_parts
  UNION ALL
  SELECT 'part_usages' AS table_name, 'full' AS load_mode, count() AS row_versions, max(_loaded_at) AS last_loaded_at FROM bmp_analytics.part_usages
  UNION ALL
  SELECT 'inspections' AS table_name, 'incremental' AS load_mode, count() AS row_versions, max(_loaded_at) AS last_loaded_at FROM bmp_analytics.inspections
  UNION ALL
  SELECT 'gps_locations' AS table_name, 'append' AS load_mode, count() AS row_versions, max(_loaded_at) AS last_loaded_at FROM bmp_analytics.gps_locations
) ORDER BY table_name;

