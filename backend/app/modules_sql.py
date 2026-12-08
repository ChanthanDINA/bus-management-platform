"""Read models for the 10 operational modules.

Every dataset is a fixed, parameter-free SQL query (no user input reaches SQL) that
returns rows with a text ``id`` column plus human-readable columns (names, not UUIDs).
``roles`` restricts access; ``None`` means any authenticated user.
"""
from dataclasses import dataclass


@dataclass(frozen=True)
class Dataset:
    sql: str
    roles: tuple[str, ...] | None = None


ADMIN = ("ADMIN",)
FINANCE = ("ADMIN", "MANAGER")

_DOC_WARN = "COALESCE((SELECT setting_value::int FROM iam.system_settings WHERE setting_key = 'fleet.document_warning_days'), 30)"
_LIC_WARN = "COALESCE((SELECT setting_value::int FROM iam.system_settings WHERE setting_key = 'drivers.licence_warning_days'), 60)"
_SPEED_LIMIT = "COALESCE((SELECT setting_value::numeric FROM iam.system_settings WHERE setting_key = 'tracking.speed_limit_kmh'), 90)"
_KHR_RATE = """COALESCE((SELECT rate FROM finance.exchange_rates
                         WHERE base_currency = 'USD' AND quote_currency = 'KHR' AND effective_from <= now()
                         ORDER BY effective_from DESC LIMIT 1), 4100)"""
_PRIMARY_DRIVER = """(SELECT d.full_name FROM operations.trip_drivers td JOIN fleet.drivers d ON d.id = td.driver_id
                      WHERE td.trip_id = t.id ORDER BY td.assignment_role LIMIT 1)"""

_FUEL_BY_BUS = """
SELECT b.id::text AS id, b.bus_code, count(f.id) AS refuels,
       COALESCE(sum(f.liters), 0) AS liters, COALESCE(sum(f.total_cost), 0) AS fuel_cost,
       COALESCE(sum(r.distance_km), 0) AS distance_km,
       round(sum(f.liters) / NULLIF(sum(r.distance_km), 0) * 100, 1) AS l_per_100km,
       round(sum(f.total_cost) / NULLIF(sum(r.distance_km), 0), 3) AS cost_per_km,
       max(f.fuel_date) AS last_refuel
FROM fleet.buses b
LEFT JOIN maintenance.fuel_transactions f ON f.bus_id = b.id
LEFT JOIN operations.trips t ON t.id = f.trip_id
LEFT JOIN network.routes r ON r.id = t.route_id
GROUP BY b.id ORDER BY b.bus_code"""

DATASETS: dict[str, Dataset] = {
    # ------------------------------------------------------------------ 1. Fleet
    "fleet.buses": Dataset("""
SELECT b.id::text AS id, b.bus_code, b.registration_number, bt.type_name,
       concat_ws(' ', b.manufacturer, b.model) AS make_model, b.manufacturing_year, b.seating_capacity,
       b.fuel_type, b.current_odometer, b.status,
       (SELECT max(expiry_date) FROM fleet.bus_documents d WHERE d.bus_id = b.id AND d.document_type = 'INSURANCE') AS insurance_expiry,
       (SELECT max(expiry_date) FROM fleet.bus_documents d WHERE d.bus_id = b.id AND d.document_type = 'REGISTRATION') AS registration_expiry
FROM fleet.buses b LEFT JOIN fleet.bus_types bt ON bt.id = b.bus_type_id
ORDER BY b.bus_code"""),
    "fleet.types": Dataset("""
SELECT bt.id::text AS id, bt.type_code, bt.type_name, bt.description, bt.default_capacity,
       count(b.id) AS bus_count, COALESCE(sum(b.seating_capacity), 0) AS total_seats
FROM fleet.bus_types bt LEFT JOIN fleet.buses b ON b.bus_type_id = bt.id
GROUP BY bt.id ORDER BY bt.type_code"""),
    "fleet.fuel": Dataset(_FUEL_BY_BUS),
    "fleet.documents": Dataset(f"""
SELECT d.id::text AS id, b.bus_code, d.document_type, d.document_number, d.provider, d.issued_date, d.expiry_date,
       (d.expiry_date - current_date) AS days_left,
       CASE WHEN d.expiry_date < current_date THEN 'EXPIRED'
            WHEN d.expiry_date <= current_date + {_DOC_WARN} THEN 'EXPIRING' ELSE 'VALID' END AS document_status
FROM fleet.bus_documents d JOIN fleet.buses b ON b.id = d.bus_id
ORDER BY d.expiry_date"""),
    "fleet.assignments": Dataset(f"""
SELECT t.id::text AS id, b.bus_code, t.trip_number, r.route_name, t.departure_at, t.expected_arrival_at,
       {_PRIMARY_DRIVER} AS driver, t.trip_status
FROM operations.trips t JOIN fleet.buses b ON b.id = t.bus_id JOIN network.routes r ON r.id = t.route_id
WHERE t.expected_arrival_at >= now() - interval '1 day'
ORDER BY t.departure_at"""),

    # ------------------------------------------------------------------ 2. Drivers & staff
    "drivers.profiles": Dataset("""
SELECT d.id::text AS id, d.full_name, d.employee_number, d.phone, d.hire_date,
       extract(year FROM age(current_date, d.hire_date))::int AS tenure_years, d.employment_status,
       count(t.id) FILTER (WHERE t.trip_status = 'COMPLETED') AS trips_completed,
       max(t.departure_at) FILTER (WHERE t.trip_status = 'COMPLETED') AS last_trip
FROM fleet.drivers d
LEFT JOIN operations.trip_drivers td ON td.driver_id = d.id
LEFT JOIN operations.trips t ON t.id = td.trip_id
GROUP BY d.id ORDER BY d.employee_number"""),
    "drivers.licences": Dataset(f"""
SELECT d.id::text AS id, d.full_name, d.employee_number, d.license_number, d.license_expiry,
       (d.license_expiry - current_date) AS days_left,
       CASE WHEN d.license_expiry IS NULL THEN 'UNKNOWN'
            WHEN d.license_expiry < current_date THEN 'EXPIRED'
            WHEN d.license_expiry <= current_date + {_LIC_WARN} THEN 'EXPIRING' ELSE 'VALID' END AS licence_status,
       d.employment_status
FROM fleet.drivers d ORDER BY d.license_expiry NULLS LAST"""),
    "drivers.assignments": Dataset("""
SELECT td.id::text AS id, d.full_name AS driver, td.assignment_role, t.trip_number, r.route_name, b.bus_code,
       t.departure_at, t.expected_arrival_at, t.trip_status
FROM operations.trip_drivers td
JOIN fleet.drivers d ON d.id = td.driver_id
JOIN operations.trips t ON t.id = td.trip_id
JOIN network.routes r ON r.id = t.route_id
JOIN fleet.buses b ON b.id = t.bus_id
ORDER BY t.departure_at DESC LIMIT 500"""),
    "drivers.attendance": Dataset("""
SELECT a.id::text AS id, a.work_date, d.full_name AS driver, d.employee_number, a.check_in_at, a.check_out_at,
       round(extract(epoch FROM a.check_out_at - a.check_in_at) / 3600.0, 1) AS hours_worked, a.status, a.notes
FROM fleet.driver_attendance a JOIN fleet.drivers d ON d.id = a.driver_id
ORDER BY a.work_date DESC, d.employee_number LIMIT 1000"""),
    "drivers.performance": Dataset("""
SELECT d.id::text AS id, d.full_name, d.employee_number,
       count(t.id) FILTER (WHERE t.trip_status = 'COMPLETED') AS trips_completed,
       round(100.0 * count(t.id) FILTER (WHERE t.trip_status = 'COMPLETED' AND t.actual_departure_at <= t.departure_at + interval '10 minutes')
             / NULLIF(count(t.id) FILTER (WHERE t.trip_status = 'COMPLETED'), 0), 1) AS on_time_pct,
       round(avg(extract(epoch FROM t.actual_departure_at - t.departure_at) / 60) FILTER (WHERE t.trip_status = 'COMPLETED'), 1) AS avg_delay_min,
       (SELECT count(*) FROM operations.trip_incidents i JOIN operations.trip_drivers x ON x.trip_id = i.trip_id
        WHERE x.driver_id = d.id AND i.incident_type IN ('DELAY', 'BREAKDOWN', 'ACCIDENT')) AS incidents,
       (SELECT round(100.0 * count(*) FILTER (WHERE status IN ('PRESENT', 'LATE')) / NULLIF(count(*) FILTER (WHERE status <> 'LEAVE'), 0), 1)
        FROM fleet.driver_attendance a WHERE a.driver_id = d.id) AS attendance_pct,
       (SELECT count(*) FROM fleet.driver_attendance a WHERE a.driver_id = d.id AND a.status = 'LATE') AS late_days
FROM fleet.drivers d
LEFT JOIN operations.trip_drivers td ON td.driver_id = d.id
LEFT JOIN operations.trips t ON t.id = td.trip_id
GROUP BY d.id ORDER BY d.employee_number"""),

    # ------------------------------------------------------------------ 3. Routes
    "routes.routes": Dataset("""
SELECT r.id::text AS id, r.route_code, r.route_name, o.station_name AS origin, ds.station_name AS destination,
       r.distance_km, r.estimated_duration_minutes, r.base_fare, r.currency,
       (SELECT count(*) FROM network.route_stops rs WHERE rs.route_id = r.id) AS stops,
       (SELECT count(*) FROM operations.trips t WHERE t.route_id = r.id AND t.departure_at >= now() - interval '30 days') AS trips_30d,
       r.status
FROM network.routes r
JOIN network.stations o ON o.id = r.origin_station_id
JOIN network.stations ds ON ds.id = r.destination_station_id
ORDER BY r.route_code"""),
    "routes.stops": Dataset("""
SELECT rs.id::text AS id, r.route_code, r.route_name, rs.stop_sequence, s.station_name, s.province,
       rs.arrival_offset_minutes, rs.departure_offset_minutes
FROM network.route_stops rs
JOIN network.routes r ON r.id = rs.route_id
JOIN network.stations s ON s.id = rs.station_id
ORDER BY r.route_code, rs.stop_sequence"""),
    "routes.stations": Dataset("""
SELECT s.id::text AS id, s.station_code, s.station_name, s.province, s.address, s.latitude, s.longitude,
       (SELECT count(DISTINCT rs.route_id) FROM network.route_stops rs WHERE rs.station_id = s.id) AS routes_served,
       CASE WHEN s.is_active THEN 'ACTIVE' ELSE 'INACTIVE' END AS status
FROM network.stations s ORDER BY s.station_name"""),
    "routes.pricing": Dataset(f"""
SELECT r.id::text AS id, r.route_code, r.route_name, r.distance_km, r.base_fare, r.currency,
       round(r.base_fare / NULLIF(r.distance_km, 0), 3) AS fare_per_km,
       round(CASE WHEN r.currency = 'USD' THEN r.base_fare * {_KHR_RATE} ELSE r.base_fare END, -2) AS fare_khr,
       (SELECT round(avg(b.total_amount), 2) FROM booking.bookings b JOIN operations.trips t ON t.id = b.trip_id
        WHERE t.route_id = r.id AND b.booking_status IN ('CONFIRMED', 'COMPLETED') AND b.created_at >= now() - interval '30 days') AS avg_paid_fare,
       (SELECT count(*) FROM booking.bookings b JOIN operations.trips t ON t.id = b.trip_id
        WHERE t.route_id = r.id AND b.created_at >= now() - interval '30 days') AS bookings_30d
FROM network.routes r ORDER BY r.route_code"""),

    # ------------------------------------------------------------------ 4. Trips & scheduling
    "trips.trips": Dataset(f"""
SELECT t.id::text AS id, t.trip_number, r.route_name, b.bus_code, {_PRIMARY_DRIVER} AS driver,
       t.departure_at, t.expected_arrival_at, t.actual_departure_at, t.actual_arrival_at,
       GREATEST(0, round(extract(epoch FROM t.actual_departure_at - t.departure_at) / 60))::int AS delay_min,
       (SELECT count(*) FROM booking.booking_seats bs WHERE bs.trip_id = t.id AND bs.seat_status IN ('HELD', 'CONFIRMED')) AS seats_booked,
       b.seating_capacity, t.trip_status
FROM operations.trips t JOIN network.routes r ON r.id = t.route_id JOIN fleet.buses b ON b.id = t.bus_id
ORDER BY t.departure_at DESC LIMIT 500"""),
    "trips.schedule": Dataset(f"""
SELECT t.id::text AS id, t.departure_at, t.expected_arrival_at, t.trip_number, r.route_name, b.bus_code,
       {_PRIMARY_DRIVER} AS driver,
       (SELECT count(*) FROM booking.booking_seats bs WHERE bs.trip_id = t.id AND bs.seat_status IN ('HELD', 'CONFIRMED')) AS seats_booked,
       b.seating_capacity, t.trip_status
FROM operations.trips t JOIN network.routes r ON r.id = t.route_id JOIN fleet.buses b ON b.id = t.bus_id
WHERE t.expected_arrival_at >= now() - interval '2 hours'
ORDER BY t.departure_at"""),
    "trips.incidents": Dataset("""
SELECT i.id::text AS id, i.reported_at, t.trip_number, r.route_name, b.bus_code, i.incident_type, i.delay_minutes,
       i.reason, t.trip_status
FROM operations.trip_incidents i
JOIN operations.trips t ON t.id = i.trip_id
JOIN network.routes r ON r.id = t.route_id
JOIN fleet.buses b ON b.id = t.bus_id
ORDER BY i.reported_at DESC"""),

    # ------------------------------------------------------------------ 5. Passengers & bookings
    "bookings.passengers": Dataset("""
SELECT p.id::text AS id, p.passenger_code, p.full_name, p.phone, p.email,
       count(b.id) AS bookings,
       count(b.id) FILTER (WHERE b.booking_status = 'COMPLETED') AS trips_travelled,
       COALESCE(sum(pay.amount) FILTER (WHERE pay.payment_status IN ('SUCCESS', 'PARTIALLY_REFUNDED')), 0)
         - COALESCE(sum(rf.amount), 0) AS net_spend,
       max(t.departure_at) FILTER (WHERE b.booking_status = 'COMPLETED') AS last_travel
FROM booking.passengers p
LEFT JOIN booking.bookings b ON b.passenger_id = p.id
LEFT JOIN operations.trips t ON t.id = b.trip_id
LEFT JOIN finance.payments pay ON pay.booking_id = b.id
LEFT JOIN finance.refunds rf ON rf.payment_id = pay.id AND rf.refund_status = 'SUCCESS'
GROUP BY p.id ORDER BY bookings DESC, p.passenger_code"""),
    "bookings.bookings": Dataset("""
SELECT b.id::text AS id, b.booking_number, p.full_name AS passenger, t.trip_number, r.route_name, t.departure_at,
       s.seat_number, b.booking_channel, b.total_amount, b.currency, b.booking_status, b.created_at
FROM booking.bookings b
JOIN booking.passengers p ON p.id = b.passenger_id
JOIN operations.trips t ON t.id = b.trip_id
JOIN network.routes r ON r.id = t.route_id
LEFT JOIN booking.booking_seats bs ON bs.booking_id = b.id
LEFT JOIN fleet.bus_seats s ON s.id = bs.seat_id
ORDER BY b.created_at DESC LIMIT 1000"""),
    "bookings.seats": Dataset("""
SELECT t.id::text AS id, t.trip_number, r.route_name, t.departure_at, b.bus_code, b.seating_capacity,
       count(bs.id) FILTER (WHERE bs.seat_status = 'CONFIRMED') AS confirmed,
       count(bs.id) FILTER (WHERE bs.seat_status = 'HELD') AS held,
       b.seating_capacity - count(bs.id) FILTER (WHERE bs.seat_status IN ('HELD', 'CONFIRMED')) AS available,
       round(100.0 * count(bs.id) FILTER (WHERE bs.seat_status IN ('HELD', 'CONFIRMED')) / b.seating_capacity, 1) AS occupancy_pct,
       t.trip_status
FROM operations.trips t
JOIN network.routes r ON r.id = t.route_id
JOIN fleet.buses b ON b.id = t.bus_id
LEFT JOIN booking.booking_seats bs ON bs.trip_id = t.id
WHERE t.departure_at >= now() - interval '2 hours' AND t.trip_status <> 'CANCELLED'
GROUP BY t.id, r.route_name, b.bus_code, b.seating_capacity
ORDER BY t.departure_at"""),
    "bookings.cancellations": Dataset("""
SELECT b.id::text AS id, b.booking_number, p.full_name AS passenger, t.trip_number, t.departure_at,
       CASE WHEN t.trip_status = 'CANCELLED' THEN 'Trip cancelled by operator' ELSE 'Cancelled by passenger' END AS reason,
       pay.amount AS paid, COALESCE(rf.amount, 0) AS refunded, b.currency, rf.refund_status, b.updated_at AS cancelled_at
FROM booking.bookings b
JOIN booking.passengers p ON p.id = b.passenger_id
JOIN operations.trips t ON t.id = b.trip_id
LEFT JOIN finance.payments pay ON pay.booking_id = b.id
LEFT JOIN finance.refunds rf ON rf.payment_id = pay.id
WHERE b.booking_status = 'CANCELLED'
ORDER BY t.departure_at DESC"""),
    "bookings.manifest": Dataset("""
SELECT bs.id::text AS id, t.trip_number, t.departure_at, r.route_name, s.seat_number,
       COALESCE(bs.traveller_name, p.full_name) AS passenger, COALESCE(bs.traveller_phone, p.phone) AS phone,
       tk.ticket_number, tk.ticket_status, tk.checked_in_at, bs.seat_status
FROM booking.booking_seats bs
JOIN operations.trips t ON t.id = bs.trip_id
JOIN network.routes r ON r.id = t.route_id
JOIN booking.bookings b ON b.id = bs.booking_id
JOIN booking.passengers p ON p.id = b.passenger_id
JOIN fleet.bus_seats s ON s.id = bs.seat_id
LEFT JOIN booking.tickets tk ON tk.booking_seat_id = bs.id
WHERE bs.seat_status IN ('HELD', 'CONFIRMED')
  AND t.departure_at BETWEEN now() - interval '12 hours' AND now() + interval '48 hours'
ORDER BY t.departure_at, length(s.seat_number), s.seat_number"""),

    # ------------------------------------------------------------------ 6. Maintenance
    "maintenance.orders": Dataset("""
SELECT mo.id::text AS id, mo.maintenance_number, b.bus_code, mo.maintenance_type, mo.description, mo.scheduled_date,
       mo.started_at, mo.completed_at, mo.odometer,
       mo.maintenance_cost + COALESCE((SELECT sum(pu.quantity * pu.unit_cost) FROM maintenance.part_usages pu WHERE pu.maintenance_order_id = mo.id), 0) AS total_cost,
       mo.currency, mo.status
FROM maintenance.maintenance_orders mo JOIN fleet.buses b ON b.id = mo.bus_id
ORDER BY CASE mo.status WHEN 'IN_PROGRESS' THEN 0 WHEN 'OPEN' THEN 1 ELSE 2 END, mo.scheduled_date DESC"""),
    "maintenance.preventive": Dataset("""
SELECT b.id::text AS id, b.bus_code, b.current_odometer,
       last.completed_at AS last_service, last.odometer AS last_service_odometer,
       last.odometer + cfg.interval_km AS next_due_odometer,
       last.odometer + cfg.interval_km - b.current_odometer AS km_remaining,
       nxt.scheduled_date AS next_scheduled,
       CASE WHEN last.odometer IS NULL THEN 'UNKNOWN'
            WHEN last.odometer + cfg.interval_km - b.current_odometer < 0 THEN 'OVERDUE'
            WHEN last.odometer + cfg.interval_km - b.current_odometer < cfg.interval_km * 0.15 THEN 'DUE_SOON'
            ELSE 'OK' END AS service_status
FROM fleet.buses b
CROSS JOIN (SELECT COALESCE((SELECT setting_value::numeric FROM iam.system_settings
                             WHERE setting_key = 'maintenance.service_interval_km'), 10000) AS interval_km) cfg
LEFT JOIN LATERAL (SELECT completed_at, odometer FROM maintenance.maintenance_orders
                   WHERE bus_id = b.id AND maintenance_type = 'PREVENTIVE' AND status = 'COMPLETED'
                   ORDER BY completed_at DESC LIMIT 1) last ON true
LEFT JOIN LATERAL (SELECT scheduled_date FROM maintenance.maintenance_orders
                   WHERE bus_id = b.id AND maintenance_type = 'PREVENTIVE' AND status = 'OPEN'
                   ORDER BY scheduled_date LIMIT 1) nxt ON true
ORDER BY b.bus_code"""),
    "maintenance.history": Dataset("""
SELECT mo.id::text AS id, mo.completed_at, mo.maintenance_number, b.bus_code, mo.maintenance_type, mo.description, mo.odometer,
       (SELECT string_agg(sp.part_name || ' ×' || pu.quantity, ', ') FROM maintenance.part_usages pu
        JOIN maintenance.spare_parts sp ON sp.id = pu.spare_part_id WHERE pu.maintenance_order_id = mo.id) AS parts_used,
       mo.maintenance_cost + COALESCE((SELECT sum(pu.quantity * pu.unit_cost) FROM maintenance.part_usages pu WHERE pu.maintenance_order_id = mo.id), 0) AS total_cost,
       mo.currency
FROM maintenance.maintenance_orders mo JOIN fleet.buses b ON b.id = mo.bus_id
WHERE mo.status = 'COMPLETED'
ORDER BY mo.completed_at DESC"""),
    "maintenance.parts": Dataset("""
SELECT sp.id::text AS id, sp.part_number, sp.part_name, sp.category, sp.unit, sp.stock_quantity, sp.reorder_level,
       sp.unit_cost, sp.currency, sp.stock_quantity * sp.unit_cost AS stock_value,
       COALESCE((SELECT sum(pu.quantity) FROM maintenance.part_usages pu
                 JOIN maintenance.maintenance_orders mo ON mo.id = pu.maintenance_order_id
                 WHERE pu.spare_part_id = sp.id AND mo.completed_at >= now() - interval '90 days'), 0) AS used_90d,
       CASE WHEN sp.stock_quantity = 0 THEN 'OUT' WHEN sp.stock_quantity <= sp.reorder_level THEN 'LOW' ELSE 'OK' END AS stock_status
FROM maintenance.spare_parts sp
ORDER BY CASE WHEN sp.stock_quantity <= sp.reorder_level THEN 0 ELSE 1 END, sp.part_number"""),
    "maintenance.costs": Dataset("""
SELECT b.id::text AS id, b.bus_code, count(mo.id) AS orders,
       COALESCE(sum(mo.maintenance_cost), 0) AS service_cost,
       COALESCE(sum(pc.parts_cost), 0) AS parts_cost,
       COALESCE(sum(mo.maintenance_cost), 0) + COALESCE(sum(pc.parts_cost), 0) AS total_cost,
       max(mo.completed_at) AS last_completed
FROM fleet.buses b
LEFT JOIN maintenance.maintenance_orders mo ON mo.bus_id = b.id AND mo.status = 'COMPLETED'
LEFT JOIN LATERAL (SELECT sum(pu.quantity * pu.unit_cost) AS parts_cost FROM maintenance.part_usages pu WHERE pu.maintenance_order_id = mo.id) pc ON true
GROUP BY b.id ORDER BY total_cost DESC"""),
    "maintenance.inspections": Dataset("""
SELECT i.id::text AS id, i.inspection_date, b.bus_code, i.inspection_type, i.inspector_name, i.result, i.odometer,
       i.next_due_date, i.notes
FROM maintenance.inspections i JOIN fleet.buses b ON b.id = i.bus_id
ORDER BY i.inspection_date DESC, b.bus_code"""),

    # ------------------------------------------------------------------ 7. Fuel & expenses
    "expenses.fuel": Dataset("""
SELECT f.id::text AS id, f.fuel_date, b.bus_code, t.trip_number, f.liters, f.price_per_liter, f.total_cost, f.currency, f.odometer
FROM maintenance.fuel_transactions f
JOIN fleet.buses b ON b.id = f.bus_id
LEFT JOIN operations.trips t ON t.id = f.trip_id
ORDER BY f.fuel_date DESC LIMIT 1000"""),
    "expenses.consumption": Dataset(_FUEL_BY_BUS),
    "expenses.driver": Dataset("""
SELECT e.id::text AS id, e.expense_date, d.full_name AS driver, c.category_name, t.trip_number, e.description, e.amount, e.currency
FROM finance.expenses e
JOIN fleet.drivers d ON d.id = e.driver_id
JOIN finance.expense_categories c ON c.id = e.category_id
LEFT JOIN operations.trips t ON t.id = e.trip_id
WHERE c.category_code <> 'SALARY'
ORDER BY e.expense_date DESC LIMIT 1000"""),
    "expenses.tolls": Dataset("""
SELECT e.id::text AS id, e.expense_date, e.expense_reference, b.bus_code, t.trip_number, r.route_name, e.amount, e.currency
FROM finance.expenses e
JOIN finance.expense_categories c ON c.id = e.category_id AND c.category_code = 'TOLL'
LEFT JOIN fleet.buses b ON b.id = e.bus_id
LEFT JOIN operations.trips t ON t.id = e.trip_id
LEFT JOIN network.routes r ON r.id = t.route_id
ORDER BY e.expense_date DESC LIMIT 1000"""),
    "expenses.operational": Dataset("""
SELECT md5(x.month::text || x.category)::text AS id, x.month, x.category, sum(x.entries) AS entries, sum(x.amount) AS amount, 'USD' AS currency
FROM (
  SELECT date_trunc('month', e.expense_date)::date AS month, c.category_name AS category, count(*) AS entries, sum(e.amount) AS amount
  FROM finance.expenses e JOIN finance.expense_categories c ON c.id = e.category_id GROUP BY 1, 2
  UNION ALL
  SELECT date_trunc('month', f.fuel_date)::date, 'Fuel', count(*), sum(f.total_cost) FROM maintenance.fuel_transactions f GROUP BY 1
  UNION ALL
  SELECT date_trunc('month', mo.completed_at)::date, 'Maintenance & parts', count(*),
         sum(mo.maintenance_cost + COALESCE((SELECT sum(pu.quantity * pu.unit_cost) FROM maintenance.part_usages pu WHERE pu.maintenance_order_id = mo.id), 0))
  FROM maintenance.maintenance_orders mo WHERE mo.status = 'COMPLETED' GROUP BY 1
) x
GROUP BY x.month, x.category ORDER BY x.month DESC, amount DESC"""),

    # ------------------------------------------------------------------ 8. GPS & tracking
    "tracking.live": Dataset("""
SELECT l.bus_id::text AS id, b.bus_code, t.trip_number, r.route_name, l.latitude, l.longitude, l.speed_kmh, l.heading, l.recorded_at,
       round(extract(epoch FROM now() - l.recorded_at) / 60)::int AS minutes_ago,
       (SELECT g.geofence_name FROM tracking.geofences g
        WHERE g.is_active AND ST_DWithin(l.location, ST_SetSRID(ST_MakePoint(g.longitude, g.latitude), 4326)::geography, g.radius_m)
        LIMIT 1) AS inside_geofence,
       CASE WHEN now() - l.recorded_at > interval '15 minutes' THEN 'OFFLINE'
            WHEN l.speed_kmh > 5 THEN 'MOVING' ELSE 'IDLE' END AS movement
FROM tracking.bus_latest_locations l
JOIN fleet.buses b ON b.id = l.bus_id
LEFT JOIN operations.trips t ON t.id = l.trip_id
LEFT JOIN network.routes r ON r.id = t.route_id
ORDER BY b.bus_code"""),
    "tracking.progress": Dataset("""
SELECT t.id::text AS id, t.trip_number, r.route_name, b.bus_code, t.actual_departure_at, t.expected_arrival_at,
       p.progress_pct,
       round(r.distance_km * (1 - p.progress_pct / 100.0), 1) AS km_remaining,
       COALESCE(l.speed_kmh, 0) AS speed_kmh,
       now() + make_interval(mins => round(r.distance_km * (1 - p.progress_pct / 100.0) / GREATEST(COALESCE(l.speed_kmh, 0), 50) * 60)::int) AS eta,
       round(extract(epoch FROM (now() + make_interval(mins => round(r.distance_km * (1 - p.progress_pct / 100.0) / GREATEST(COALESCE(l.speed_kmh, 0), 50) * 60)::int))
                                - t.expected_arrival_at) / 60)::int AS eta_vs_plan_min,
       t.trip_status
FROM operations.trips t
JOIN network.routes r ON r.id = t.route_id
JOIN fleet.buses b ON b.id = t.bus_id
JOIN network.stations o ON o.id = r.origin_station_id
JOIN network.stations ds ON ds.id = r.destination_station_id
LEFT JOIN tracking.bus_latest_locations l ON l.bus_id = t.bus_id AND l.trip_id = t.id
CROSS JOIN LATERAL (SELECT LEAST(100, GREATEST(0, round(COALESCE(
    (100.0 * ST_Distance(o.location, l.location) / NULLIF(ST_Distance(o.location, ds.location), 0))::numeric,
    100.0 * extract(epoch FROM now() - t.actual_departure_at) / NULLIF(extract(epoch FROM t.expected_arrival_at - t.departure_at), 0)), 1))) AS progress_pct) p
WHERE t.trip_status = 'IN_PROGRESS'
ORDER BY t.actual_departure_at"""),
    "tracking.geofences": Dataset("""
SELECT g.id::text AS id, g.geofence_name, s.station_name, g.latitude, g.longitude, g.radius_m,
       (SELECT count(*) FROM tracking.bus_latest_locations l
        WHERE ST_DWithin(l.location, ST_SetSRID(ST_MakePoint(g.longitude, g.latitude), 4326)::geography, g.radius_m)) AS buses_inside,
       CASE WHEN g.is_active THEN 'ACTIVE' ELSE 'INACTIVE' END AS status
FROM tracking.geofences g LEFT JOIN network.stations s ON s.id = g.station_id
ORDER BY g.geofence_name"""),
    "tracking.history": Dataset(f"""
SELECT g.id::text AS id, g.recorded_at, b.bus_code, t.trip_number, g.latitude, g.longitude, g.speed_kmh, g.heading,
       CASE WHEN g.speed_kmh > {_SPEED_LIMIT} THEN 'OVER_LIMIT' ELSE 'OK' END AS speed_check
FROM tracking.gps_locations g
JOIN fleet.buses b ON b.id = g.bus_id
LEFT JOIN operations.trips t ON t.id = g.trip_id
ORDER BY g.recorded_at DESC LIMIT 500"""),

    # ------------------------------------------------------------------ 9. Finance & revenue
    "finance.revenue": Dataset("""
SELECT r.id::text AS id, r.route_code, r.route_name,
       count(p.id) FILTER (WHERE p.payment_status IN ('SUCCESS', 'PARTIALLY_REFUNDED', 'REFUNDED')) AS payments,
       COALESCE(sum(p.amount), 0) AS gross_revenue,
       COALESCE(sum(rf.amount), 0) AS refunds,
       COALESCE(sum(p.amount), 0) - COALESCE(sum(rf.amount), 0) AS net_revenue,
       round(avg(p.amount), 2) AS avg_ticket, 'USD' AS currency
FROM network.routes r
LEFT JOIN operations.trips t ON t.route_id = r.id
LEFT JOIN booking.bookings b ON b.trip_id = t.id
LEFT JOIN finance.payments p ON p.booking_id = b.id AND p.paid_at >= now() - interval '30 days'
LEFT JOIN finance.refunds rf ON rf.payment_id = p.id AND rf.refund_status = 'SUCCESS'
GROUP BY r.id ORDER BY net_revenue DESC""", FINANCE),
    "finance.payments": Dataset("""
SELECT p.id::text AS id, p.paid_at, p.payment_reference, b.booking_number, pa.full_name AS passenger, p.payment_method,
       p.amount, p.currency, p.payment_status, p.provider_reference
FROM finance.payments p
JOIN booking.bookings b ON b.id = p.booking_id
JOIN booking.passengers pa ON pa.id = b.passenger_id
ORDER BY p.paid_at DESC NULLS LAST LIMIT 1000""", FINANCE),
    "finance.refunds": Dataset("""
SELECT rf.id::text AS id, rf.refunded_at, rf.refund_reference, p.payment_reference, b.booking_number, pa.full_name AS passenger,
       rf.amount, rf.currency, rf.refund_status
FROM finance.refunds rf
JOIN finance.payments p ON p.id = rf.payment_id
JOIN booking.bookings b ON b.id = p.booking_id
JOIN booking.passengers pa ON pa.id = b.passenger_id
ORDER BY rf.created_at DESC""", FINANCE),
    "finance.staff_costs": Dataset("""
SELECT md5(d.id::text || date_trunc('month', e.expense_date)::text) AS id, date_trunc('month', e.expense_date)::date AS month,
       d.full_name AS staff, d.employee_number,
       COALESCE(sum(e.amount) FILTER (WHERE c.category_code = 'SALARY'), 0) AS salary,
       COALESCE(sum(e.amount) FILTER (WHERE c.category_code <> 'SALARY'), 0) AS allowances,
       sum(e.amount) AS total_cost, 'USD' AS currency
FROM finance.expenses e
JOIN fleet.drivers d ON d.id = e.driver_id
JOIN finance.expense_categories c ON c.id = e.category_id
GROUP BY d.id, date_trunc('month', e.expense_date)
ORDER BY month DESC, d.employee_number""", FINANCE),
    "finance.profitability": Dataset("""
WITH trips AS (
  SELECT t.id, t.route_id FROM operations.trips t
  WHERE t.trip_status = 'COMPLETED' AND t.departure_at >= now() - interval '30 days'
), revenue AS (
  SELECT tr.route_id, sum(p.amount) - COALESCE(sum(rf.amount), 0) AS net
  FROM trips tr JOIN booking.bookings b ON b.trip_id = tr.id
  JOIN finance.payments p ON p.booking_id = b.id
  LEFT JOIN finance.refunds rf ON rf.payment_id = p.id AND rf.refund_status = 'SUCCESS'
  GROUP BY tr.route_id
), fuel AS (
  SELECT tr.route_id, sum(f.total_cost) AS cost FROM trips tr JOIN maintenance.fuel_transactions f ON f.trip_id = tr.id GROUP BY tr.route_id
), trip_exp AS (
  SELECT tr.route_id, sum(e.amount) AS cost FROM trips tr JOIN finance.expenses e ON e.trip_id = tr.id GROUP BY tr.route_id
)
SELECT r.id::text AS id, r.route_code, r.route_name,
       (SELECT count(*) FROM trips tr WHERE tr.route_id = r.id) AS trips,
       COALESCE(rv.net, 0) AS net_revenue, COALESCE(fu.cost, 0) AS fuel_cost, COALESCE(te.cost, 0) AS trip_expenses,
       COALESCE(rv.net, 0) - COALESCE(fu.cost, 0) - COALESCE(te.cost, 0) AS operating_profit,
       round(100 * (COALESCE(rv.net, 0) - COALESCE(fu.cost, 0) - COALESCE(te.cost, 0)) / NULLIF(rv.net, 0), 1) AS margin_pct,
       round(COALESCE(rv.net, 0) / NULLIF((SELECT count(*) FROM trips tr WHERE tr.route_id = r.id) * r.distance_km, 0), 3) AS revenue_per_km,
       'USD' AS currency
FROM network.routes r
LEFT JOIN revenue rv ON rv.route_id = r.id
LEFT JOIN fuel fu ON fu.route_id = r.id
LEFT JOIN trip_exp te ON te.route_id = r.id
ORDER BY operating_profit DESC""", FINANCE),

    # ------------------------------------------------------------------ 10. Administration & security
    "admin.users": Dataset("""
SELECT u.id::text AS id, u.username, u.full_name, u.email, u.phone,
       COALESCE(string_agg(r.role_code, ', ' ORDER BY r.role_code), '') AS roles, u.status, u.last_login_at, u.created_at
FROM iam.users u
LEFT JOIN iam.user_roles ur ON ur.user_id = u.id
LEFT JOIN iam.roles r ON r.id = ur.role_id
GROUP BY u.id ORDER BY u.username""", ADMIN),
    "admin.roles": Dataset("""
SELECT r.id::text AS id, r.role_code, r.role_name, r.description,
       (SELECT count(*) FROM iam.user_roles ur WHERE ur.role_id = r.id) AS users,
       COALESCE((SELECT string_agg(p.permission_code, ', ' ORDER BY p.permission_code) FROM iam.role_permissions rp
                 JOIN iam.permissions p ON p.id = rp.permission_id WHERE rp.role_id = r.id), '') AS permissions
FROM iam.roles r ORDER BY r.role_code""", ADMIN),
    "admin.audit": Dataset("""
SELECT a.id::text AS id, a.created_at, COALESCE(u.username, 'system') AS username, a.action, a.entity_type,
       a.entity_id::text AS entity_id, host(a.ip_address) AS ip_address, COALESCE(a.new_values::text, '') AS changes
FROM audit.activity_logs a LEFT JOIN iam.users u ON u.id = a.user_id
ORDER BY a.created_at DESC LIMIT 1000""", ADMIN),
    "admin.settings": Dataset("""
SELECT setting_key AS id, category, setting_key, setting_value, description, updated_at
FROM iam.system_settings ORDER BY category, setting_key""", ADMIN),
    "admin.monitoring": Dataset("""
SELECT m.id, m.component, m.metric, m.value, m.status FROM (
  SELECT 'db-size' AS id, 'PostgreSQL' AS component, 'Database size' AS metric,
         pg_size_pretty(pg_database_size(current_database())) AS value, 'HEALTHY' AS status
  UNION ALL
  SELECT 'db-conn', 'PostgreSQL', 'Active connections',
         (SELECT count(*) FROM pg_stat_activity WHERE datname = current_database())::text || ' / ' || current_setting('max_connections'),
         CASE WHEN (SELECT count(*) FROM pg_stat_activity) > current_setting('max_connections')::int * 0.8 THEN 'WARNING' ELSE 'HEALTHY' END
  UNION ALL
  SELECT 'db-version', 'PostgreSQL', 'Server version', split_part(version(), ',', 1), 'HEALTHY'
  UNION ALL
  SELECT 'etl-last', 'Analytics ETL', 'Last successful load to ClickHouse',
         COALESCE((SELECT to_char(now() - max(finished_at), 'HH24"h "MI"m ago"') FROM integration.etl_runs
                   WHERE status = 'SUCCESS' AND load_mode IN ('incremental', 'full')), 'never'),
         CASE WHEN (SELECT max(finished_at) FROM integration.etl_runs WHERE status = 'SUCCESS'
                    AND load_mode IN ('incremental', 'full')) > now() - interval '45 minutes' THEN 'HEALTHY' ELSE 'WARNING' END
  UNION ALL
  SELECT 'etl-failed', 'Analytics ETL', 'Failed table loads (24h)',
         (SELECT count(*) FROM integration.etl_runs WHERE status = 'FAILED' AND started_at > now() - interval '24 hours')::text,
         CASE WHEN (SELECT count(*) FROM integration.etl_runs WHERE status = 'FAILED' AND started_at > now() - interval '1 hour') > 0
              THEN 'WARNING' ELSE 'HEALTHY' END
  UNION ALL
  SELECT 'outbox', 'Integration', 'Pending outbox events',
         (SELECT count(*) FROM integration.outbox_events WHERE published_at IS NULL)::text,
         CASE WHEN (SELECT count(*) FROM integration.outbox_events WHERE published_at IS NULL AND created_at < now() - interval '1 hour') > 0
              THEN 'WARNING' ELSE 'HEALTHY' END
  UNION ALL
  SELECT 'gps', 'GPS tracking', 'Latest position received',
         COALESCE(to_char(now() - (SELECT max(recorded_at) FROM tracking.bus_latest_locations), 'HH24"h "MI"m ago"'), 'no data'),
         CASE WHEN (SELECT max(recorded_at) FROM tracking.bus_latest_locations) > now() - interval '15 minutes' THEN 'HEALTHY' ELSE 'WARNING' END
  UNION ALL
  SELECT 'rows-trips', 'Data volume', 'Trips', (SELECT count(*) FROM operations.trips)::text, 'HEALTHY'
  UNION ALL
  SELECT 'rows-bookings', 'Data volume', 'Bookings', (SELECT count(*) FROM booking.bookings)::text, 'HEALTHY'
  UNION ALL
  SELECT 'rows-gps', 'Data volume', 'GPS points', (SELECT count(*) FROM tracking.gps_locations)::text, 'HEALTHY'
  UNION ALL
  SELECT 'rows-audit', 'Data volume', 'Audit log entries', (SELECT count(*) FROM audit.activity_logs)::text, 'HEALTHY'
) m""", ADMIN),
}

KPI_SQL = f"""
SELECT
  -- fleet
  (SELECT count(*) FROM fleet.buses WHERE status <> 'RETIRED') AS fleet_total,
  (SELECT count(*) FROM fleet.buses WHERE status = 'AVAILABLE') AS fleet_available,
  (SELECT count(*) FROM fleet.buses WHERE status IN ('IN_SERVICE', 'ASSIGNED')) AS fleet_in_service,
  (SELECT count(*) FROM fleet.buses WHERE status = 'UNDER_MAINTENANCE') AS fleet_maintenance,
  (SELECT count(*) FROM fleet.bus_documents WHERE expiry_date <= current_date + {_DOC_WARN}) AS fleet_docs_attention,
  -- drivers
  (SELECT count(*) FROM fleet.drivers WHERE employment_status = 'ACTIVE') AS drivers_active,
  (SELECT count(*) FROM fleet.driver_attendance WHERE work_date = current_date AND status IN ('PRESENT', 'LATE')) AS drivers_on_duty,
  (SELECT count(*) FROM fleet.driver_attendance WHERE work_date = current_date AND status IN ('ABSENT', 'LEAVE')) AS drivers_absent,
  (SELECT count(*) FROM fleet.drivers WHERE license_expiry <= current_date + {_LIC_WARN}) AS drivers_licence_attention,
  -- routes
  (SELECT count(*) FROM network.routes WHERE status = 'ACTIVE') AS routes_active,
  (SELECT count(*) FROM network.stations WHERE is_active) AS routes_stations,
  (SELECT round(avg(distance_km)) FROM network.routes) AS routes_avg_distance,
  (SELECT round(avg(base_fare), 2) FROM network.routes WHERE currency = 'USD') AS routes_avg_fare,
  -- trips
  (SELECT count(*) FROM operations.trips WHERE departure_at::date = current_date) AS trips_today,
  (SELECT count(*) FROM operations.trips WHERE trip_status = 'IN_PROGRESS') AS trips_in_progress,
  (SELECT count(*) FROM operations.trips WHERE departure_at > now() AND trip_status IN ('SCHEDULED', 'BOARDING', 'DELAYED')) AS trips_upcoming,
  (SELECT round(100.0 * count(*) FILTER (WHERE actual_departure_at <= departure_at + interval '10 minutes') / NULLIF(count(*), 0), 1)
     FROM operations.trips WHERE trip_status = 'COMPLETED' AND departure_at >= now() - interval '7 days') AS trips_on_time_pct,
  (SELECT count(*) FROM operations.trips WHERE trip_status = 'CANCELLED' AND departure_at >= now() - interval '7 days') AS trips_cancelled_7d,
  -- bookings
  (SELECT count(*) FROM booking.bookings WHERE created_at >= date_trunc('day', now())) AS bookings_today,
  (SELECT count(*) FROM booking.booking_seats bs JOIN operations.trips t ON t.id = bs.trip_id
     WHERE t.departure_at > now() AND bs.seat_status IN ('HELD', 'CONFIRMED')) AS bookings_upcoming_seats,
  (SELECT count(*) FROM booking.bookings WHERE booking_status = 'CANCELLED' AND updated_at >= now() - interval '7 days') AS bookings_cancelled_7d,
  (SELECT count(*) FROM booking.passengers) AS bookings_passengers,
  -- maintenance
  (SELECT count(*) FROM maintenance.maintenance_orders WHERE status = 'OPEN') AS maint_open,
  (SELECT count(*) FROM maintenance.maintenance_orders WHERE status = 'IN_PROGRESS') AS maint_in_progress,
  (SELECT count(*) FROM maintenance.spare_parts WHERE stock_quantity <= reorder_level) AS maint_low_stock,
  (SELECT COALESCE(sum(mo.maintenance_cost), 0) + COALESCE((SELECT sum(pu.quantity * pu.unit_cost) FROM maintenance.part_usages pu
       JOIN maintenance.maintenance_orders m2 ON m2.id = pu.maintenance_order_id WHERE m2.completed_at >= now() - interval '30 days'), 0)
     FROM maintenance.maintenance_orders mo WHERE mo.completed_at >= now() - interval '30 days') AS maint_cost_30d,
  -- fuel & expenses
  (SELECT COALESCE(sum(total_cost), 0) FROM maintenance.fuel_transactions WHERE fuel_date >= now() - interval '30 days') AS exp_fuel_cost_30d,
  (SELECT COALESCE(sum(liters), 0) FROM maintenance.fuel_transactions WHERE fuel_date >= now() - interval '30 days') AS exp_fuel_liters_30d,
  (SELECT COALESCE(sum(e.amount), 0) FROM finance.expenses e JOIN finance.expense_categories c ON c.id = e.category_id
     WHERE c.category_code = 'TOLL' AND e.expense_date >= current_date - 30) AS exp_tolls_30d,
  (SELECT COALESCE(sum(amount), 0) FROM finance.expenses WHERE expense_date >= current_date - 30) AS exp_total_30d,
  -- tracking
  (SELECT count(*) FROM tracking.bus_latest_locations WHERE recorded_at > now() - interval '15 minutes') AS gps_reporting,
  (SELECT count(*) FROM tracking.bus_latest_locations WHERE recorded_at > now() - interval '15 minutes' AND speed_kmh > 5) AS gps_moving,
  (SELECT round(avg(speed_kmh)) FROM tracking.bus_latest_locations WHERE recorded_at > now() - interval '15 minutes' AND speed_kmh > 5) AS gps_avg_speed,
  (SELECT count(*) FROM tracking.geofences WHERE is_active) AS gps_geofences,
  -- finance
  (SELECT COALESCE(sum(amount), 0) FROM finance.payments WHERE paid_at >= now() - interval '30 days') AS fin_gross_30d,
  (SELECT COALESCE(sum(amount), 0) FROM finance.refunds WHERE refund_status = 'SUCCESS' AND created_at >= now() - interval '30 days') AS fin_refunds_30d,
  (SELECT count(*) FROM finance.payments WHERE paid_at >= date_trunc('day', now())) AS fin_payments_today,
  (SELECT COALESCE(sum(amount), 0) FROM finance.payments WHERE paid_at >= now() - interval '30 days')
    - (SELECT COALESCE(sum(amount), 0) FROM finance.refunds WHERE refund_status = 'SUCCESS' AND created_at >= now() - interval '30 days')
    - (SELECT COALESCE(sum(total_cost), 0) FROM maintenance.fuel_transactions WHERE fuel_date >= now() - interval '30 days')
    - (SELECT COALESCE(sum(amount), 0) FROM finance.expenses WHERE expense_date >= current_date - 30) AS fin_profit_30d,
  -- administration
  (SELECT count(*) FROM iam.users WHERE status = 'ACTIVE') AS admin_users_active,
  (SELECT count(*) FROM iam.roles) AS admin_roles,
  (SELECT count(*) FROM audit.activity_logs WHERE created_at >= now() - interval '24 hours') AS admin_audit_24h,
  (SELECT round(pg_database_size(current_database()) / 1048576.0)) AS admin_db_mb
"""
