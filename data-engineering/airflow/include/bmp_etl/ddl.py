"""ClickHouse schema for the analytics warehouse, generated from spec.TABLES.

Every table is ReplacingMergeTree(_version) ordered by id:
  incremental tables: _version = PostgreSQL updated_at, so the newest row version wins
  full / append tables: _version = load time
Read current state with FINAL, e.g.  SELECT * FROM bmp_analytics.trips FINAL
"""
from .spec import KINDS, TABLES, Table

DB = "bmp_analytics"


def table_ddl(t: Table) -> list[str]:
    id_type = "Int64" if t.id_kind == "int" else "String"
    cols = [f"id {id_type}"] + [f"{c} {KINDS[k][0]}" for c, k in t.columns]
    cols += ["_version DateTime64(6, 'UTC')", "_loaded_at DateTime64(3, 'UTC') DEFAULT now64(3)"]
    create = (f"CREATE TABLE IF NOT EXISTS {DB}.{t.name} (\n  " + ",\n  ".join(cols) +
              f"\n) ENGINE = ReplacingMergeTree(_version) ORDER BY {t.order_by}")
    # Schema evolution: columns added to the spec later are added to existing tables.
    alters = [f"ALTER TABLE {DB}.{t.name} ADD COLUMN IF NOT EXISTS {c} {KINDS[k][0]}" for c, k in t.columns]
    return [create, *alters]


MARTS = [
    f"""CREATE OR REPLACE VIEW {DB}.v_trip_facts AS
SELECT t.id AS trip_id, t.trip_number, toDate(t.departure_at, 'Asia/Phnom_Penh') AS service_date,
       t.departure_at, t.trip_status, t.route_id, r.route_code, r.route_name, r.distance_km,
       t.bus_id, b.bus_code, b.seating_capacity,
       dateDiff('minute', t.departure_at, t.actual_departure_at) AS departure_delay_min,
       s.seats_sold, p.gross_revenue, p.refunds, p.gross_revenue - p.refunds AS net_revenue,
       f.fuel_cost, f.liters
FROM (SELECT * FROM {DB}.trips FINAL) AS t
LEFT JOIN (SELECT * FROM {DB}.routes FINAL) AS r ON r.id = t.route_id
LEFT JOIN (SELECT * FROM {DB}.buses FINAL) AS b ON b.id = t.bus_id
LEFT JOIN (SELECT trip_id, countIf(seat_status IN ('CONFIRMED', 'HELD')) AS seats_sold
           FROM {DB}.booking_seats FINAL GROUP BY trip_id) AS s ON s.trip_id = t.id
LEFT JOIN (SELECT bk.trip_id AS trip_id, sum(pay.amount) AS gross_revenue, sum(rf.refunded) AS refunds
           FROM (SELECT * FROM {DB}.payments FINAL WHERE payment_status != 'FAILED') AS pay
           JOIN (SELECT id, trip_id FROM {DB}.bookings FINAL) AS bk ON bk.id = pay.booking_id
           LEFT JOIN (SELECT payment_id, sum(amount) AS refunded FROM {DB}.refunds FINAL
                      WHERE refund_status = 'SUCCESS' GROUP BY payment_id) AS rf ON rf.payment_id = pay.id
           GROUP BY bk.trip_id) AS p ON p.trip_id = t.id
LEFT JOIN (SELECT trip_id, sum(total_cost) AS fuel_cost, sum(liters) AS liters
           FROM {DB}.fuel_transactions FINAL WHERE trip_id IS NOT NULL GROUP BY trip_id) AS f ON f.trip_id = t.id
SETTINGS join_use_nulls = 0""",

    f"""CREATE OR REPLACE VIEW {DB}.v_route_performance_30d AS
SELECT route_code, route_name,
       countIf(trip_status = 'COMPLETED') AS completed_trips,
       countIf(trip_status = 'CANCELLED') AS cancelled_trips,
       sum(s_sold) AS seats_sold,
       round(100 * sum(s_sold) / nullIf(sumIf(seating_capacity, trip_status != 'CANCELLED'), 0), 1) AS load_factor_pct,
       round(100 * countIf(trip_status = 'COMPLETED' AND departure_delay_min <= 10) / nullIf(countIf(trip_status = 'COMPLETED'), 0), 1) AS on_time_pct,
       sum(s_net) AS net_revenue, sum(s_fuel) AS fuel_cost, sum(s_net) - sum(s_fuel) AS contribution,
       round(sum(s_net) / nullIf(sumIf(distance_km, trip_status = 'COMPLETED'), 0), 3) AS revenue_per_km
FROM (SELECT *, seats_sold AS s_sold, net_revenue AS s_net, fuel_cost AS s_fuel FROM {DB}.v_trip_facts)
WHERE departure_at >= now() - INTERVAL 30 DAY AND departure_at <= now()
GROUP BY route_code, route_name
ORDER BY net_revenue DESC""",

    f"""CREATE OR REPLACE VIEW {DB}.v_revenue_daily AS
SELECT toDate(p.paid_at, 'Asia/Phnom_Penh') AS day, p.payment_method,
       count() AS payments, sum(p.amount) AS gross, sum(rf.refunded) AS refunds, sum(p.amount) - sum(rf.refunded) AS net
FROM (SELECT * FROM {DB}.payments FINAL WHERE paid_at IS NOT NULL AND payment_status != 'FAILED') AS p
LEFT JOIN (SELECT payment_id, sum(amount) AS refunded FROM {DB}.refunds FINAL WHERE refund_status = 'SUCCESS' GROUP BY payment_id) AS rf
  ON rf.payment_id = p.id
GROUP BY day, p.payment_method
ORDER BY day DESC, gross DESC
SETTINGS join_use_nulls = 0""",

    f"""CREATE OR REPLACE VIEW {DB}.v_booking_funnel_daily AS
SELECT toDate(created_at, 'Asia/Phnom_Penh') AS day, booking_channel,
       count() AS bookings,
       countIf(booking_status IN ('CONFIRMED', 'COMPLETED')) AS confirmed,
       countIf(booking_status = 'PENDING') AS pending,
       countIf(booking_status = 'CANCELLED') AS cancelled,
       countIf(booking_status = 'EXPIRED') AS expired,
       round(100 * confirmed / bookings, 1) AS conversion_pct
FROM {DB}.bookings FINAL
GROUP BY day, booking_channel
ORDER BY day DESC, bookings DESC""",

    f"""CREATE OR REPLACE VIEW {DB}.v_fleet_fuel AS
SELECT b.bus_code, count() AS refuels, sum(f.liters) AS liters, sum(f.total_cost) AS fuel_cost,
       round(sum(f.liters) / nullIf(sum(t.distance_km), 0) * 100, 1) AS l_per_100km
FROM (SELECT * FROM {DB}.fuel_transactions FINAL) AS f
JOIN (SELECT id, bus_code FROM {DB}.buses FINAL) AS b ON b.id = f.bus_id
LEFT JOIN (SELECT trip_id, distance_km FROM {DB}.v_trip_facts) AS t ON t.trip_id = f.trip_id
GROUP BY b.bus_code
ORDER BY b.bus_code
SETTINGS join_use_nulls = 0""",

    f"""CREATE OR REPLACE VIEW {DB}.v_maintenance_cost_by_bus AS
SELECT b.bus_code, count() AS orders,
       sum(mo.maintenance_cost) AS service_cost, sum(pc.parts_cost) AS parts_cost,
       sum(mo.maintenance_cost) + sum(pc.parts_cost) AS total_cost
FROM (SELECT * FROM {DB}.maintenance_orders FINAL WHERE status = 'COMPLETED') AS mo
JOIN (SELECT id, bus_code FROM {DB}.buses FINAL) AS b ON b.id = mo.bus_id
LEFT JOIN (SELECT maintenance_order_id, sum(quantity * unit_cost) AS parts_cost FROM {DB}.part_usages FINAL
           GROUP BY maintenance_order_id) AS pc ON pc.maintenance_order_id = mo.id
GROUP BY b.bus_code
ORDER BY total_cost DESC
SETTINGS join_use_nulls = 0""",

    f"""CREATE TABLE IF NOT EXISTS {DB}.trip_daily (
  service_date Date, route_id String, route_code String, route_name String,
  trip_count UInt64, completed_trips UInt64, cancelled_trips UInt64, seats_offered UInt64, passengers UInt64,
  load_factor_pct Nullable(Float64), gross_revenue Decimal(18, 2), refunds Decimal(18, 2), net_revenue Decimal(18, 2),
  fuel_cost Decimal(18, 2), refreshed_at DateTime DEFAULT now()
) ENGINE = MergeTree ORDER BY (service_date, route_id)""",
]

# Rebuilt by the ETL after every load (staging table + atomic EXCHANGE).
TRIP_DAILY_SELECT = f"""
SELECT service_date, route_id, any(route_code) AS route_code, any(route_name) AS route_name,
       count() AS trip_count,
       countIf(trip_status = 'COMPLETED') AS completed_trips,
       countIf(trip_status = 'CANCELLED') AS cancelled_trips,
       sumIf(seating_capacity, trip_status != 'CANCELLED') AS seats_offered,
       sum(s_sold) AS passengers,
       round(100 * sum(s_sold) / nullIf(sumIf(seating_capacity, trip_status != 'CANCELLED'), 0), 1) AS load_factor_pct,
       toDecimal64(sum(s_gross), 2) AS gross_revenue, toDecimal64(sum(s_refunds), 2) AS refunds,
       toDecimal64(sum(s_net), 2) AS net_revenue, toDecimal64(sum(s_fuel), 2) AS fuel_cost,
       now() AS refreshed_at
FROM (SELECT *, seats_sold AS s_sold, gross_revenue AS s_gross, refunds AS s_refunds, net_revenue AS s_net, fuel_cost AS s_fuel
      FROM {DB}.v_trip_facts)
GROUP BY service_date, route_id"""


def freshness_view() -> str:
    parts = [f"SELECT '{t.name}' AS table_name, '{t.mode}' AS load_mode, count() AS row_versions, max(_loaded_at) AS last_loaded_at "
             f"FROM {DB}.{t.name}" for t in TABLES]
    return (f"CREATE OR REPLACE VIEW {DB}.v_load_freshness AS\n"
            f"SELECT *, dateDiff('minute', last_loaded_at, now64(3, 'UTC')) AS minutes_since_load FROM (\n  "
            + "\n  UNION ALL\n  ".join(parts) + "\n) ORDER BY table_name")


def all_statements() -> list[str]:
    stmts = [f"CREATE DATABASE IF NOT EXISTS {DB}"]
    for t in TABLES:
        stmts += table_ddl(t)
    return stmts + MARTS + [freshness_view()]


def _normalise(ch_type: str) -> str:
    return ch_type.replace(" ", "").replace("'", "")


def ensure(client) -> int:
    """Create or upgrade the warehouse schema. Idempotent; returns the number of statements run.

    New columns are added; columns whose type changed in the spec are altered in place.
    """
    stmts = all_statements()
    for s in stmts:
        client.command(s)
    existing = {(r[0], r[1]): r[2] for r in client.query(
        f"SELECT table, name, type FROM system.columns WHERE database = '{DB}'").result_rows}
    altered = 0
    for t in TABLES:
        for col, kind in t.columns:
            wanted = KINDS[kind][0]
            have = existing.get((t.name, col))
            if have is not None and _normalise(have) != _normalise(wanted):
                client.command(f"ALTER TABLE {DB}.{t.name} MODIFY COLUMN {col} {wanted}")
                altered += 1
    return len(stmts) + altered


def to_sql_script() -> str:
    """The same DDL as a SQL file, for documentation and manual setup."""
    return ";\n\n".join(all_statements()) + ";\n"
