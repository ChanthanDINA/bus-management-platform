-- =============================================================================
-- demo_data.sql  —  OPTIONAL demonstration data for all 10 modules.
-- Development / demo only. Load with:  .\scripts\load-demo-data.ps1
--
-- Everything is generated relative to now(), so each load contains completed,
-- in-progress and upcoming trips. Values are deterministic (hash-based), satisfy
-- every schema constraint, and the script refuses to load twice.
-- All people, companies and identifiers are fictional.
-- =============================================================================
\set ON_ERROR_STOP on
SELECT EXISTS (SELECT 1 FROM operations.trips WHERE trip_number LIKE 'DEMO-%') AS demo_loaded \gset
\if :demo_loaded
  \echo 'Demo data is already loaded; nothing to do.'
  \quit
\endif

BEGIN;

-- Deterministic 0..99 "random" value derived from a text key.
CREATE FUNCTION pg_temp.h(t text) RETURNS int LANGUAGE sql IMMUTABLE AS
$$ SELECT (abs(hashtext(t)::bigint) % 100)::int $$;

-- ---------------------------------------------------------------------------
-- Fleet: three more buses, seats, realistic attributes, documents
-- ---------------------------------------------------------------------------
UPDATE fleet.buses b SET
  manufacturer = COALESCE(b.manufacturer, v.mf),
  model = COALESCE(b.model, v.model),
  manufacturing_year = COALESCE(b.manufacturing_year, v.yr),
  fuel_type = COALESCE(b.fuel_type, 'DIESEL')
FROM (VALUES ('BMP-BUS-001','Hyundai','Universe Noble',2020),
             ('BMP-BUS-002','Yutong','ZK6122H',2018),
             ('BMP-BUS-003','Isuzu','Gala Mid',2022)) v(code, mf, model, yr)
WHERE b.bus_code = v.code;

INSERT INTO fleet.buses (bus_code, registration_number, bus_type_id, manufacturer, model, manufacturing_year, seating_capacity, fuel_type, current_odometer, status)
SELECT v.code, v.reg, bt.id, v.mf, v.model, v.yr, v.cap, 'DIESEL', 0, 'AVAILABLE'
FROM (VALUES ('BMP-BUS-004','PP-3B-1204','STD','Hyundai','Universe',2019,45),
             ('BMP-BUS-005','PP-3C-5531','VIP','Yutong','ZK6122H9',2021,28),
             ('BMP-BUS-006','PP-2E-7780','SLP','King Long','XMQ6129',2017,36)) v(code, reg, type, mf, model, yr, cap)
JOIN fleet.bus_types bt ON bt.type_code = v.type
ON CONFLICT (bus_code) DO NOTHING;

INSERT INTO fleet.bus_seats (bus_id, seat_number, seat_type, is_active)
SELECT b.id, 'S' || g,
       CASE bt.type_code WHEN 'VIP' THEN 'VIP' WHEN 'SLP' THEN 'SLEEPER' ELSE CASE WHEN g <= 2 THEN 'ACCESSIBLE' ELSE 'STANDARD' END END,
       true
FROM fleet.buses b
JOIN fleet.bus_types bt ON bt.id = b.bus_type_id
CROSS JOIN LATERAL generate_series(1, b.seating_capacity) g
WHERE b.bus_code IN ('BMP-BUS-004','BMP-BUS-005','BMP-BUS-006')
ON CONFLICT (bus_id, seat_number) DO NOTHING;

CREATE TEMP TABLE d_bus AS
SELECT b.id, b.bus_code, b.seating_capacity, row_number() OVER (ORDER BY b.bus_code)::int AS idx,
       (60000 + row_number() OVER (ORDER BY b.bus_code) * 41237)::numeric AS base_odo
FROM fleet.buses b;

INSERT INTO fleet.bus_documents (bus_id, document_type, document_number, provider, issued_date, expiry_date)
SELECT b.id, 'INSURANCE', 'POL-' || to_char(now(), 'YY') || '-' || lpad((b.idx * 7311)::text, 6, '0'), 'Demo Mekong Assurance',
       current_date - (365 - e.days_left), current_date + e.days_left
FROM d_bus b
JOIN (VALUES (1, 210), (2, 18), (3, 140), (4, -6), (5, 305), (6, 75)) e(idx, days_left) ON e.idx = b.idx
UNION ALL
SELECT b.id, 'REGISTRATION', 'REG-' || replace(bus.registration_number, '-', ''), 'Vehicle Registration Office',
       current_date - (730 - e.days_left), current_date + e.days_left
FROM d_bus b
JOIN fleet.buses bus ON bus.id = b.id
JOIN (VALUES (1, 400), (2, 260), (3, 27), (4, 590), (5, 120), (6, 9)) e(idx, days_left) ON e.idx = b.idx
UNION ALL
SELECT b.id, 'ROAD_PERMIT', 'RP-' || lpad((b.idx * 991)::text, 5, '0'), 'Provincial Transport Department',
       current_date - 200, current_date + 165 + b.idx * 10
FROM d_bus b
ON CONFLICT (document_type, document_number) DO NOTHING;

-- ---------------------------------------------------------------------------
-- Drivers & staff
-- ---------------------------------------------------------------------------
INSERT INTO fleet.drivers (employee_number, license_number, license_expiry, employment_status, hire_date, full_name, phone)
VALUES
  ('EMP-1001', 'KH-DL-480211', current_date + 420, 'ACTIVE',    DATE '2017-03-12', 'Sok Dara',       '+855 12 345 678'),
  ('EMP-1002', 'KH-DL-480377', current_date + 25,  'ACTIVE',    DATE '2018-07-01', 'Chan Vannak',    '+855 17 220 931'),
  ('EMP-1003', 'KH-DL-481902', current_date + 610, 'ACTIVE',    DATE '2019-01-20', 'Keo Rithy',      '+855 92 610 448'),
  ('EMP-1004', 'KH-DL-482015', current_date + 190, 'ACTIVE',    DATE '2020-05-04', 'Lim Sambath',    '+855 11 804 512'),
  ('EMP-1005', 'KH-DL-483340', current_date + 49,  'ACTIVE',    DATE '2021-09-15', 'Heng Piseth',    '+855 15 377 260'),
  ('EMP-1006', 'KH-DL-484118', current_date + 730, 'ACTIVE',    DATE '2022-02-28', 'Chea Kosal',     '+855 96 145 873'),
  ('EMP-1007', 'KH-DL-485526', current_date + 300, 'ACTIVE',    DATE '2023-06-10', 'Meas Sophea',    '+855 78 990 214'),
  ('EMP-1008', 'KH-DL-479004', current_date - 12,  'SUSPENDED', DATE '2016-11-03', 'Pich Visal',     '+855 10 552 097')
ON CONFLICT (employee_number) DO NOTHING;

CREATE TEMP TABLE d_driver AS
SELECT id, employee_number, row_number() OVER (ORDER BY employee_number)::int AS idx
FROM fleet.drivers WHERE employee_number LIKE 'EMP-10%';

-- ---------------------------------------------------------------------------
-- Trips: one departure per bus per day, from 12 days ago to 4 days ahead.
-- Bus 6 is in the workshop, so it has no trips in the last 3 days or the future.
-- ---------------------------------------------------------------------------
CREATE TEMP TABLE d_route AS
SELECT id, route_code, base_fare, currency, estimated_duration_minutes AS dur, distance_km,
       origin_station_id, destination_station_id, (row_number() OVER (ORDER BY route_code) - 1)::int AS ridx
FROM network.routes;

CREATE TEMP TABLE d_t AS
SELECT gen_random_uuid() AS id,
       'DEMO-' || to_char(t.dep_local, 'YYMMDD') || '-' || b.idx AS trip_number,
       r.id AS route_id, b.id AS bus_id, b.idx AS bidx, r.dur, r.base_fare, r.currency, r.distance_km,
       r.origin_station_id, r.destination_station_id,
       (t.dep_local AT TIME ZONE 'Asia/Phnom_Penh') AS dep
FROM d_bus b
CROSS JOIN generate_series(-12, 4) d
CROSS JOIN LATERAL (
  SELECT date_trunc('day', now() AT TIME ZONE 'Asia/Phnom_Penh') + make_interval(days => d, mins => 300 + b.idx * 90) AS dep_local
) t
JOIN d_route r ON r.ridx = (b.idx + d + 48) % 4
WHERE b.idx <= 6 AND (b.idx <> 6 OR d <= -4);

ALTER TABLE d_t ADD COLUMN arr timestamptz, ADD COLUMN hv int, ADD COLUMN delay int,
                ADD COLUMN status text, ADD COLUMN act_dep timestamptz, ADD COLUMN act_arr timestamptz;
UPDATE d_t SET arr = dep + make_interval(mins => dur), hv = pg_temp.h(trip_number);
UPDATE d_t SET delay = CASE WHEN hv BETWEEN 6 AND 30 THEN 5 + hv % 40 ELSE 0 END;
UPDATE d_t SET status = CASE
  WHEN hv < 6 THEN 'CANCELLED'
  WHEN arr + make_interval(mins => delay) <= now() THEN 'COMPLETED'
  WHEN dep + make_interval(mins => delay) <= now() THEN 'IN_PROGRESS'
  WHEN delay > 0 AND dep - now() < interval '24 hours' THEN 'DELAYED'
  WHEN dep - now() < interval '45 minutes' THEN 'BOARDING'
  ELSE 'SCHEDULED' END;
UPDATE d_t SET act_dep = dep + make_interval(mins => delay) WHERE status IN ('COMPLETED', 'IN_PROGRESS');
UPDATE d_t SET act_arr = arr + make_interval(mins => delay) WHERE status = 'COMPLETED';

INSERT INTO operations.trips (id, trip_number, route_id, bus_id, departure_at, expected_arrival_at,
                              actual_departure_at, actual_arrival_at, trip_status, notes, created_at)
SELECT id, trip_number, route_id, bus_id, dep, arr, act_dep, act_arr, status,
       CASE WHEN status = 'CANCELLED' THEN 'Cancelled by operations'
            WHEN delay > 0 THEN 'Departed ' || delay || ' min late' END,
       dep - interval '20 days'
FROM d_t;

-- Primary driver per bus (driver n drives bus n); relief driver 7 is spare.
INSERT INTO operations.trip_drivers (trip_id, driver_id, assignment_role, assigned_at)
SELECT t.id, d.id, 'PRIMARY', t.dep - interval '5 days'
FROM d_t t JOIN d_driver d ON d.idx = t.bidx;

INSERT INTO operations.driver_assignments (trip_id, driver_id, duty_period, assignment_role)
SELECT t.id, d.id, tstzrange(t.dep - interval '45 minutes', t.arr + make_interval(mins => t.delay) + interval '30 minutes', '[)'), 'PRIMARY'
FROM d_t t JOIN d_driver d ON d.idx = t.bidx
WHERE t.status <> 'CANCELLED';

INSERT INTO operations.trip_incidents (trip_id, incident_type, delay_minutes, reason, reported_at)
SELECT id, 'CANCELLATION', 0,
       (ARRAY['Low passenger demand on this departure', 'Severe weather warning on National Road', 'Vehicle reassigned after mechanical fault'])[1 + hv % 3],
       dep - interval '6 hours'
FROM d_t WHERE status = 'CANCELLED'
UNION ALL
SELECT id, CASE WHEN hv IN (29, 30) THEN 'BREAKDOWN' ELSE 'DELAY' END, delay,
       CASE WHEN hv IN (29, 30) THEN 'Tyre puncture near Skun; replaced on site'
            ELSE (ARRAY['Heavy traffic leaving Phnom Penh', 'Road works on National Road 6', 'Late boarding of group booking', 'Waiting for connecting passengers', 'Police checkpoint inspection'])[1 + hv % 5] END,
       dep + make_interval(mins => delay)
FROM d_t WHERE delay > 0 AND status IN ('COMPLETED', 'IN_PROGRESS', 'DELAYED');

-- Bus status and odometer reflect the generated activity.
UPDATE fleet.buses b SET current_odometer = d.base_odo + COALESCE(x.km, 0)
FROM d_bus d
LEFT JOIN (SELECT bus_id, sum(distance_km) km FROM d_t WHERE status IN ('COMPLETED', 'IN_PROGRESS') GROUP BY bus_id) x ON x.bus_id = d.id
WHERE b.id = d.id;
UPDATE fleet.buses SET status = 'AVAILABLE' WHERE id IN (SELECT id FROM d_bus);
UPDATE fleet.buses SET status = 'ASSIGNED'   WHERE id IN (SELECT bus_id FROM d_t WHERE status IN ('BOARDING', 'DELAYED'));
UPDATE fleet.buses SET status = 'IN_SERVICE' WHERE id IN (SELECT bus_id FROM d_t WHERE status = 'IN_PROGRESS');
UPDATE fleet.buses SET status = 'UNDER_MAINTENANCE' WHERE id = (SELECT id FROM d_bus WHERE idx = 6);

-- ---------------------------------------------------------------------------
-- Passengers & bookings (one seat per booking)
-- ---------------------------------------------------------------------------
INSERT INTO booking.passengers (passenger_code, full_name, phone, email, created_at)
SELECT 'PAX-' || lpad(g::text, 5, '0'),
       (ARRAY['Sok','Chan','Keo','Lim','Heng','Chea','Meas','Pich','Sam','Ouk','Kim','Nhem','Ly','Seng','Touch','Prak'])[1 + (g * 7) % 16]
       || ' ' ||
       (ARRAY['Dara','Sophea','Vannak','Sreymom','Rithy','Bopha','Kosal','Chanthou','Piseth','Sokha','Malis','Visal','Nary','Sovann','Raksmey','Theary','Pheaktra','Kunthea','Sambath','Davy'])[1 + (g * 11) % 20],
       '+855 ' || (ARRAY['10','12','15','17','70','78','92','96'])[1 + g % 8] || ' ' || lpad(((g * 7919) % 1000000)::text, 6, '0'),
       CASE WHEN g % 3 = 0 THEN NULL ELSE 'passenger' || g || '@example.com' END,
       now() - make_interval(days => 30 + g)
FROM generate_series(1, 90) g
ON CONFLICT (passenger_code) DO NOTHING;

CREATE TEMP TABLE d_pax AS
SELECT id, row_number() OVER (ORDER BY passenger_code)::int AS idx FROM booking.passengers WHERE passenger_code LIKE 'PAX-%';

CREATE TEMP TABLE d_bk AS
SELECT t.id AS trip_id, t.trip_number, t.bus_id, t.status AS tstatus, t.dep, t.act_dep, t.base_fare, t.currency,
       s.id AS seat_id, s.rn,
       pg_temp.h(t.trip_number || '-b' || s.rn) AS bh,
       1 + (abs(hashtext(t.trip_number || '-p' || s.rn)::bigint) % (SELECT count(*) FROM d_pax))::int AS pax_idx
FROM d_t t
CROSS JOIN LATERAL (
  SELECT bs.id, row_number() OVER (ORDER BY length(bs.seat_number), bs.seat_number)::int AS rn, count(*) OVER () AS cap
  FROM fleet.bus_seats bs WHERE bs.bus_id = t.bus_id AND bs.is_active
) s
WHERE s.rn <= greatest(2, floor(s.cap * CASE
        WHEN t.dep <= now() THEN 0.55 + (t.hv % 40) / 100.0
        ELSE greatest(0.12, 0.75 - extract(epoch FROM t.dep - now()) / 86400.0 * 0.15) END));

ALTER TABLE d_bk ADD COLUMN booking_id uuid DEFAULT gen_random_uuid(), ADD COLUMN bstatus text, ADD COLUMN created timestamptz;
UPDATE d_bk SET bstatus = CASE
  WHEN tstatus = 'CANCELLED' THEN 'CANCELLED'
  WHEN tstatus = 'COMPLETED' THEN CASE WHEN bh < 4 THEN 'CANCELLED' ELSE 'COMPLETED' END
  WHEN tstatus = 'IN_PROGRESS' THEN CASE WHEN bh < 3 THEN 'CANCELLED' ELSE 'CONFIRMED' END
  ELSE CASE WHEN bh < 10 THEN 'PENDING' WHEN bh < 14 THEN 'CANCELLED' ELSE 'CONFIRMED' END END,
  created = least(now() - interval '10 minutes', dep - make_interval(hours => 4 + bh * 3));

INSERT INTO booking.bookings (id, booking_number, passenger_id, trip_id, booking_status, booking_channel,
                              total_amount, currency, expires_at, created_at)
SELECT b.booking_id, 'BMP-' || upper(substr(md5(b.trip_id::text || b.seat_id::text), 1, 12)), p.id, b.trip_id, b.bstatus,
       (ARRAY['WEB','MOBILE','COUNTER','AGENT','CALL_CENTER'])[1 + b.bh % 5],
       b.base_fare, b.currency,
       CASE WHEN b.bstatus = 'PENDING' THEN now() + interval '8 minutes' END,
       b.created
FROM d_bk b JOIN d_pax p ON p.idx = b.pax_idx;

INSERT INTO booking.booking_seats (booking_id, trip_id, bus_id, seat_id, fare_amount, seat_status, hold_expires_at, created_at)
SELECT booking_id, trip_id, bus_id, seat_id, base_fare,
       CASE bstatus WHEN 'PENDING' THEN 'HELD' WHEN 'CANCELLED' THEN 'CANCELLED' ELSE 'CONFIRMED' END,
       CASE WHEN bstatus = 'PENDING' THEN now() + interval '8 minutes' END,
       created
FROM d_bk;

INSERT INTO booking.tickets (ticket_number, booking_seat_id, ticket_status, issued_at, checked_in_at)
SELECT 'TKT-' || upper(substr(md5(bs.id::text), 1, 10)), bs.id,
       CASE WHEN b.bstatus = 'CANCELLED' THEN 'REFUNDED'
            WHEN b.tstatus IN ('COMPLETED', 'IN_PROGRESS') THEN 'USED'
            ELSE 'ISSUED' END,
       b.created + interval '6 minutes',
       CASE WHEN b.bstatus <> 'CANCELLED' AND b.tstatus IN ('COMPLETED', 'IN_PROGRESS') THEN b.act_dep - interval '20 minutes' END
FROM d_bk b JOIN booking.booking_seats bs ON bs.booking_id = b.booking_id
WHERE b.bstatus <> 'PENDING';

-- Payments for every non-pending booking; cancellations are refunded.
INSERT INTO finance.payments (payment_reference, booking_id, amount, currency, payment_method, payment_status, provider_reference, paid_at, created_at)
SELECT 'PAY-' || upper(substr(md5(b.booking_id::text), 1, 12)), b.booking_id, b.base_fare, b.currency,
       (ARRAY['KHQR','CASH','CARD','KHQR','BANK_TRANSFER'])[1 + b.bh % 5],
       CASE WHEN b.bstatus <> 'CANCELLED' THEN 'SUCCESS'
            WHEN b.tstatus = 'CANCELLED' THEN 'REFUNDED' ELSE 'PARTIALLY_REFUNDED' END,
       CASE WHEN b.bh % 5 IN (0, 3) THEN 'KHQR-' || upper(substr(md5(b.seat_id::text || b.trip_id::text), 1, 10)) END,
       b.created + interval '5 minutes', b.created + interval '4 minutes'
FROM d_bk b WHERE b.bstatus <> 'PENDING';

INSERT INTO finance.refunds (payment_id, refund_reference, amount, currency, refund_status, refunded_at, created_at)
SELECT p.id, 'RF-' || upper(substr(md5(p.id::text), 1, 10)),
       CASE WHEN b.tstatus = 'CANCELLED' THEN p.amount ELSE round(p.amount * 0.8, 2) END,
       p.currency, 'SUCCESS',
       least(now(), greatest(p.paid_at, b.dep - interval '6 hours') + interval '1 hour'),
       least(now(), greatest(p.paid_at, b.dep - interval '6 hours'))
FROM d_bk b JOIN finance.payments p ON p.booking_id = b.booking_id
WHERE b.bstatus = 'CANCELLED';

-- ---------------------------------------------------------------------------
-- Fuel, expenses
-- ---------------------------------------------------------------------------
INSERT INTO maintenance.fuel_transactions (bus_id, trip_id, fuel_date, liters, price_per_liter, total_cost, currency, odometer)
SELECT f.bus_id, f.id, f.act_arr + interval '30 minutes', f.liters, f.ppl, round(f.liters * f.ppl, 2), 'USD', f.odo
FROM (
  SELECT t.bus_id, t.id, t.act_arr,
         round(t.distance_km * (0.27 + (t.hv % 9) / 100.0), 1) AS liters,
         round(1.02 + (t.hv % 12) / 100.0, 2) AS ppl,
         d.base_odo + sum(t.distance_km) OVER (PARTITION BY t.bus_id ORDER BY t.dep) AS odo
  FROM d_t t JOIN d_bus d ON d.id = t.bus_id
  WHERE t.status = 'COMPLETED'
) f;

INSERT INTO finance.expenses (expense_reference, category_id, bus_id, trip_id, driver_id, amount, currency, description, expense_date)
SELECT 'EXP-T-' || upper(substr(md5(t.id::text), 1, 10)), c.id, t.bus_id, t.id, d.id,
       round(3 + (t.hv % 6) + t.distance_km / 100.0, 2), 'USD', 'Expressway and bridge tolls', (t.act_dep AT TIME ZONE 'Asia/Phnom_Penh')::date
FROM d_t t JOIN d_driver d ON d.idx = t.bidx JOIN finance.expense_categories c ON c.category_code = 'TOLL'
WHERE t.status = 'COMPLETED'
UNION ALL
SELECT 'EXP-A-' || upper(substr(md5(t.id::text), 1, 10)), c.id, t.bus_id, t.id, d.id,
       CASE WHEN t.dur > 300 THEN 8.00 ELSE 5.00 END, 'USD', 'Driver meal and road allowance', (t.act_dep AT TIME ZONE 'Asia/Phnom_Penh')::date
FROM d_t t JOIN d_driver d ON d.idx = t.bidx JOIN finance.expense_categories c ON c.category_code = 'OTHER'
WHERE t.status = 'COMPLETED'
UNION ALL
SELECT 'EXP-S-' || d.employee_number || '-' || to_char(m, 'YYMM'), c.id, NULL, NULL, d.id,
       480 + d.idx * 25, 'USD', 'Monthly salary', m::date
FROM d_driver d
CROSS JOIN generate_series(date_trunc('month', now()) - interval '2 months', date_trunc('month', now()) - interval '1 month', interval '1 month') m
JOIN finance.expense_categories c ON c.category_code = 'SALARY'
UNION ALL
SELECT 'EXP-I-' || b.bus_code, c.id, b.id, NULL, NULL, 1250 + b.idx * 180, 'USD', 'Annual comprehensive insurance premium', current_date - 40 - b.idx * 3
FROM d_bus b JOIN finance.expense_categories c ON c.category_code = 'INSURANCE'
UNION ALL
SELECT 'EXP-O-' || to_char(m, 'YYMM') || '-' || x.k, c.id, NULL, NULL, NULL, x.amt, 'USD', x.descr, m::date + 4
FROM generate_series(date_trunc('month', now()) - interval '1 month', date_trunc('month', now()), interval '1 month') m
CROSS JOIN (VALUES ('RENT', 1800, 'Terminal office and depot rent'), ('UTIL', 340, 'Depot electricity and water'), ('IT', 220, 'Software subscriptions and connectivity')) x(k, amt, descr)
JOIN finance.expense_categories c ON c.category_code = 'OTHER';

-- ---------------------------------------------------------------------------
-- Maintenance: work orders, parts usage, inspections
-- ---------------------------------------------------------------------------
CREATE TEMP TABLE d_mo AS
SELECT gen_random_uuid() AS id, b.id AS bus_id, b.idx, m.*
FROM d_bus b
CROSS JOIN (VALUES
  (1, 'PREVENTIVE', '10,000 km service: engine oil, filters, brake check', -34, 'COMPLETED', 165.00),
  (2, 'INSPECTION', 'Quarterly safety inspection',                          -20, 'COMPLETED',  45.00),
  (3, 'PREVENTIVE', 'Scheduled 10,000 km service',                            9, 'OPEN',        0.00)
) m(seq, mtype, descr, day_offset, status, cost)
UNION ALL
SELECT gen_random_uuid(), b.id, b.idx, 4, 'CORRECTIVE', 'Replace worn brake pads and front disc', -12, 'COMPLETED', 395.00
FROM d_bus b WHERE b.idx IN (2, 4)
UNION ALL
SELECT gen_random_uuid(), b.id, b.idx, 5, 'CORRECTIVE', 'A/C compressor failure; compressor replaced', -7, 'COMPLETED', 860.00
FROM d_bus b WHERE b.idx = 5
UNION ALL
SELECT gen_random_uuid(), b.id, b.idx, 6, 'EMERGENCY', 'Engine overheating; radiator and water pump diagnosis', -3, 'IN_PROGRESS', 0.00
FROM d_bus b WHERE b.idx = 6;

INSERT INTO maintenance.maintenance_orders (id, maintenance_number, bus_id, maintenance_type, description, scheduled_date,
                                            started_at, completed_at, odometer, maintenance_cost, currency, status, created_at)
SELECT mo.id, 'MO-' || to_char(now(), 'YY') || '-' || lpad((mo.idx * 10 + mo.seq)::text, 4, '0'), mo.bus_id, mo.mtype, mo.descr,
       current_date + mo.day_offset,
       CASE WHEN mo.status <> 'OPEN' THEN (current_date + mo.day_offset) + time '08:00' END,
       CASE WHEN mo.status = 'COMPLETED' THEN (current_date + mo.day_offset) + time '16:30' END,
       b.current_odometer - CASE WHEN mo.day_offset < 0 THEN abs(mo.day_offset) * 180 ELSE 0 END,
       mo.cost, 'USD', mo.status, (current_date + least(mo.day_offset, 0) - 3)::timestamptz
FROM d_mo mo JOIN fleet.buses b ON b.id = mo.bus_id;

INSERT INTO maintenance.part_usages (maintenance_order_id, spare_part_id, quantity, unit_cost)
SELECT mo.id, sp.id, u.qty, sp.unit_cost
FROM d_mo mo
JOIN (VALUES (1, 'FLT-OIL-01', 1), (1, 'FLT-AIR-02', 1), (1, 'FLT-FUL-03', 1), (1, 'OIL-ENG-15', 18),
             (4, 'BRK-PAD-01', 1), (4, 'BRK-DSC-02', 1), (5, 'AC-COMP-01', 1), (5, 'BLT-ALT-01', 1)) u(seq, part, qty)
  ON u.seq = mo.seq
JOIN maintenance.spare_parts sp ON sp.part_number = u.part
WHERE mo.status = 'COMPLETED';

INSERT INTO maintenance.inspections (bus_id, inspection_date, inspection_type, inspector_name, result, odometer, next_due_date, notes)
SELECT b.id, current_date - g, 'DAILY', (ARRAY['Ouk Sovann', 'Ly Theary'])[1 + g % 2],
       CASE WHEN pg_temp.h(b.bus_code || g) < 6 THEN 'CONDITIONAL' ELSE 'PASS' END,
       bus.current_odometer - g * 300, current_date - g + 1,
       CASE WHEN pg_temp.h(b.bus_code || g) < 6 THEN 'Low tyre pressure rear axle; corrected before departure' END
FROM d_bus b JOIN fleet.buses bus ON bus.id = b.id
CROSS JOIN generate_series(0, 6) g
WHERE b.idx <> 6 OR g >= 4
UNION ALL
SELECT b.id, current_date - 20 - b.idx, 'REGULATORY', 'Provincial Transport Inspector',
       CASE WHEN b.idx = 6 THEN 'FAIL' WHEN b.idx = 3 THEN 'CONDITIONAL' ELSE 'PASS' END,
       bus.current_odometer - 3600, current_date + 160 - b.idx,
       CASE WHEN b.idx = 6 THEN 'Cooling system leak; re-inspection required after repair'
            WHEN b.idx = 3 THEN 'Emergency exit signage to be replaced' END
FROM d_bus b JOIN fleet.buses bus ON bus.id = b.id;

-- ---------------------------------------------------------------------------
-- Driver attendance (last 14 days)
-- ---------------------------------------------------------------------------
INSERT INTO fleet.driver_attendance (driver_id, work_date, check_in_at, check_out_at, status, notes)
SELECT d.id, a.work_date,
       CASE WHEN a.st IN ('PRESENT', 'LATE') THEN (a.work_date + time '05:30' + make_interval(mins => CASE WHEN a.st = 'LATE' THEN 15 + a.hv % 30 ELSE a.hv % 10 END)) AT TIME ZONE 'Asia/Phnom_Penh' END,
       CASE WHEN a.st IN ('PRESENT', 'LATE') AND a.work_date < current_date THEN (a.work_date + time '19:00' + make_interval(mins => a.hv % 50)) AT TIME ZONE 'Asia/Phnom_Penh' END,
       a.st,
       CASE a.st WHEN 'LEAVE' THEN 'Approved annual leave' WHEN 'ABSENT' THEN 'Sick; no medical certificate yet' END
FROM d_driver d
CROSS JOIN LATERAL (
  SELECT (current_date - g) AS work_date, pg_temp.h(d.employee_number || g) AS hv,
         CASE WHEN pg_temp.h(d.employee_number || g) < 4 THEN 'ABSENT'
              WHEN pg_temp.h(d.employee_number || g) < 9 THEN 'LEAVE'
              WHEN pg_temp.h(d.employee_number || g) < 20 THEN 'LATE'
              ELSE 'PRESENT' END AS st
  FROM generate_series(0, 13) g
) a
WHERE d.idx <= 7;

-- ---------------------------------------------------------------------------
-- GPS: a ping every 5 minutes along each trip that ran in the last 24h
-- ---------------------------------------------------------------------------
CREATE TEMP TABLE d_gps AS
SELECT t.bus_id, t.id AS trip_id, t.trip_number, p.ts,
       o.latitude::float8 AS lat1, o.longitude::float8 AS lon1, ds.latitude::float8 AS lat2, ds.longitude::float8 AS lon2,
       least(1.0, extract(epoch FROM p.ts - t.act_dep) / extract(epoch FROM (t.arr - t.dep))) AS frac,
       row_number() OVER (PARTITION BY t.id ORDER BY p.ts) AS n
FROM d_t t
JOIN network.stations o ON o.id = t.origin_station_id
JOIN network.stations ds ON ds.id = t.destination_station_id
CROSS JOIN LATERAL generate_series(t.act_dep, least(now(), coalesce(t.act_arr, now())), interval '5 minutes') p(ts)
WHERE t.status IN ('IN_PROGRESS', 'COMPLETED') AND t.act_dep > now() - interval '24 hours'
  AND o.latitude IS NOT NULL AND ds.latitude IS NOT NULL;

INSERT INTO tracking.gps_locations (recorded_at, bus_id, trip_id, latitude, longitude, location, speed_kmh, heading, received_at, source_event_id)
SELECT g.ts, g.bus_id, g.trip_id,
       round((g.lat1 + (g.lat2 - g.lat1) * g.frac + sin(g.frac * pi()) * 0.06)::numeric, 6),
       round((g.lon1 + (g.lon2 - g.lon1) * g.frac)::numeric, 6),
       ST_SetSRID(ST_MakePoint(g.lon1 + (g.lon2 - g.lon1) * g.frac, g.lat1 + (g.lat2 - g.lat1) * g.frac + sin(g.frac * pi()) * 0.06), 4326)::geography,
       CASE WHEN g.frac >= 1 THEN 0 ELSE 42 + pg_temp.h(g.trip_number || g.n) / 2.2 END,
       round(((degrees(atan2(g.lon2 - g.lon1, g.lat2 - g.lat1)) + 360)::numeric % 360), 1),
       g.ts + interval '2 seconds',
       'demo-' || g.trip_number || '-' || g.n
FROM d_gps g;

INSERT INTO tracking.bus_latest_locations (bus_id, trip_id, latitude, longitude, location, speed_kmh, heading, recorded_at, received_at)
SELECT DISTINCT ON (bus_id) bus_id, trip_id, latitude, longitude, location, speed_kmh, heading, recorded_at, received_at
FROM tracking.gps_locations
WHERE source_event_id LIKE 'demo-%'
ORDER BY bus_id, recorded_at DESC
ON CONFLICT (bus_id) DO UPDATE SET trip_id = EXCLUDED.trip_id, latitude = EXCLUDED.latitude, longitude = EXCLUDED.longitude,
  location = EXCLUDED.location, speed_kmh = EXCLUDED.speed_kmh, heading = EXCLUDED.heading,
  recorded_at = EXCLUDED.recorded_at, received_at = EXCLUDED.received_at;

-- ---------------------------------------------------------------------------
-- Administration: staff accounts (unusable random password) and audit trail
-- ---------------------------------------------------------------------------
INSERT INTO iam.users (username, email, password_hash, full_name, phone, status, last_login_at)
VALUES
  ('sreymom.ops',  'sreymom.ops@example.com',  '$argon2id$v=19$m=65536,t=3,p=4$qvtoofzlvsafwCNVAiztuA$hfsQrtWVuEfaHEZtld4Yxq/MpaeqwTLgn5HWL17CE6E', 'Sam Sreymom',   '+855 12 900 111', 'ACTIVE',   now() - interval '35 minutes'),
  ('vannak.mgr',   'vannak.mgr@example.com',   '$argon2id$v=19$m=65536,t=3,p=4$qvtoofzlvsafwCNVAiztuA$hfsQrtWVuEfaHEZtld4Yxq/MpaeqwTLgn5HWL17CE6E', 'Ouk Vannak',    '+855 12 900 222', 'ACTIVE',   now() - interval '3 hours'),
  ('rithy.mnt',    'rithy.mnt@example.com',    '$argon2id$v=19$m=65536,t=3,p=4$qvtoofzlvsafwCNVAiztuA$hfsQrtWVuEfaHEZtld4Yxq/MpaeqwTLgn5HWL17CE6E', 'Nhem Rithy',    '+855 12 900 333', 'ACTIVE',   now() - interval '1 day'),
  ('bopha.counter','bopha.counter@example.com','$argon2id$v=19$m=65536,t=3,p=4$qvtoofzlvsafwCNVAiztuA$hfsQrtWVuEfaHEZtld4Yxq/MpaeqwTLgn5HWL17CE6E', 'Seng Bopha',    '+855 12 900 444', 'ACTIVE',   now() - interval '2 hours'),
  ('kosal.former', 'kosal.former@example.com', '$argon2id$v=19$m=65536,t=3,p=4$qvtoofzlvsafwCNVAiztuA$hfsQrtWVuEfaHEZtld4Yxq/MpaeqwTLgn5HWL17CE6E', 'Touch Kosal',   '+855 12 900 555', 'INACTIVE', now() - interval '90 days')
ON CONFLICT (username) DO NOTHING;

INSERT INTO iam.user_roles (user_id, role_id)
SELECT u.id, r.id FROM iam.users u
JOIN (VALUES ('sreymom.ops', 'OPERATOR'), ('vannak.mgr', 'MANAGER'), ('rithy.mnt', 'MAINTENANCE'),
             ('bopha.counter', 'OPERATOR'), ('kosal.former', 'OPERATOR')) v(username, role) ON v.username = u.username
JOIN iam.roles r ON r.role_code = v.role
ON CONFLICT DO NOTHING;

INSERT INTO audit.activity_logs (user_id, action, entity_type, entity_id, old_values, new_values, ip_address, created_at)
SELECT u.id, a.action, a.entity_type, a.entity_id, a.old_values, a.new_values, ('10.20.' || (n % 4) || '.' || (20 + n % 200))::inet, a.created_at
FROM (
  SELECT row_number() OVER () AS n, x.* FROM (
    SELECT 'sreymom.ops' AS who, 'TRIP_STATUS_CHANGED' AS action, 'TRIP' AS entity_type, t.id AS entity_id,
           jsonb_build_object('trip_status', 'SCHEDULED') AS old_values, jsonb_build_object('trip_status', t.status) AS new_values,
           coalesce(t.act_dep, t.dep) AS created_at
    FROM d_t t WHERE t.status IN ('IN_PROGRESS', 'CANCELLED', 'DELAYED', 'BOARDING')
    UNION ALL
    SELECT 'bopha.counter', 'BOOKING_CONFIRMED', 'BOOKING', b.booking_id, jsonb_build_object('booking_status', 'PENDING'),
           jsonb_build_object('booking_status', 'CONFIRMED'), b.created + interval '5 minutes'
    FROM d_bk b WHERE b.bstatus IN ('CONFIRMED') AND b.bh % 7 = 0
    UNION ALL
    SELECT 'rithy.mnt', CASE mo.status WHEN 'OPEN' THEN 'MAINTENANCE_SCHEDULED' ELSE 'MAINTENANCE_UPDATED' END, 'MAINTENANCE_ORDER', mo.id,
           NULL, jsonb_build_object('status', mo.status, 'type', mo.mtype), (current_date + least(mo.day_offset, 0))::timestamptz + interval '9 hours'
    FROM d_mo mo
    UNION ALL
    SELECT 'vannak.mgr', 'SETTING_UPDATED', 'SYSTEM_SETTING', NULL, jsonb_build_object('value', '70'), jsonb_build_object('key', 'booking.refund_percent', 'value', '80'),
           now() - interval '5 days'
  ) x
) a
JOIN iam.users u ON u.username = a.who;

COMMIT;

SELECT 'Demo data loaded' AS result,
       (SELECT count(*) FROM operations.trips WHERE trip_number LIKE 'DEMO-%') AS trips,
       (SELECT count(*) FROM booking.bookings) AS bookings,
       (SELECT count(*) FROM tracking.gps_locations) AS gps_points;
