"""What the ETL copies from PostgreSQL to ClickHouse: the single source of truth.

Each table has a load mode:
  incremental  rows with updated_at newer than the last load (minus an overlap window);
               ClickHouse ReplacingMergeTree keeps the newest version of each id
  append       immutable rows (GPS points): ids greater than the last loaded id
  full         small reference tables: reload everything into a staging table, then swap
The nightly DAG reloads every table in full, which also removes rows deleted in PostgreSQL.

Personal data stays in PostgreSQL: passenger/traveller names, phones, emails and driver
names are never selected.
"""
from dataclasses import dataclass, field

# kind -> (ClickHouse type, PostgreSQL select expression; {c} is the column name)
KINDS: dict[str, tuple[str, str]] = {
    "uuid":   ("String",                          "{c}::text"),
    "nuuid":  ("Nullable(String)",                "{c}::text"),
    "str":    ("String",                          "{c}::text"),
    "nstr":   ("Nullable(String)",                "{c}::text"),
    "lc":     ("LowCardinality(String)",          "{c}::text"),
    "nlc":    ("LowCardinality(Nullable(String))", "{c}::text"),
    "ts":     ("DateTime64(6, 'UTC')",            "{c}"),
    "nts":    ("Nullable(DateTime64(6, 'UTC'))",  "{c}"),
    "date":   ("Date",                            "{c}"),
    "ndate":  ("Nullable(Date)",                  "{c}"),
    "money":  ("Decimal(18, 2)",                  "{c}::numeric(18,2)"),
    "nmoney": ("Nullable(Decimal(18, 2))",        "{c}::numeric(18,2)"),
    "dec3":   ("Decimal(18, 3)",                  "{c}::numeric(18,3)"),
    "dec4":   ("Decimal(18, 4)",                  "{c}::numeric(18,4)"),
    "int":    ("Int64",                           "{c}::bigint"),
    "nint":   ("Nullable(Int64)",                 "{c}::bigint"),
    "float":  ("Nullable(Float64)",               "{c}::float8"),
    "bool":   ("UInt8",                           "({c})::int"),
}


@dataclass(frozen=True)
class Table:
    name: str                      # ClickHouse table in bmp_analytics
    source: str                    # schema.table in PostgreSQL
    mode: str                      # incremental | append | full
    columns: list[tuple[str, str]] = field(default_factory=list)  # (column, kind); id is implicit
    cursor: str = "updated_at"     # watermark column (incremental) or id (append)
    id_kind: str = "uuid"

    @property
    def order_by(self) -> str:
        return "id"


TABLES: list[Table] = [
    # ---------------------------------------------------------------- network
    Table("stations", "network.stations", "full", [
        ("station_code", "str"), ("station_name", "str"), ("province", "lc"), ("latitude", "float"),
        ("longitude", "float"), ("is_active", "bool"), ("updated_at", "ts")]),
    Table("routes", "network.routes", "incremental", [
        ("route_code", "str"), ("route_name", "str"), ("origin_station_id", "uuid"), ("destination_station_id", "uuid"),
        ("distance_km", "nmoney"), ("estimated_duration_minutes", "nint"), ("base_fare", "money"), ("currency", "lc"),
        ("status", "lc"), ("updated_at", "ts")]),
    Table("route_stops", "network.route_stops", "full", [
        ("route_id", "uuid"), ("station_id", "uuid"), ("stop_sequence", "int"),
        ("arrival_offset_minutes", "nint"), ("departure_offset_minutes", "nint")]),
    # ---------------------------------------------------------------- fleet
    Table("bus_types", "fleet.bus_types", "full", [
        ("type_code", "lc"), ("type_name", "str"), ("default_capacity", "int")]),
    Table("buses", "fleet.buses", "incremental", [
        ("bus_code", "str"), ("registration_number", "str"), ("bus_type_id", "nuuid"), ("manufacturer", "nstr"),
        ("model", "nstr"), ("manufacturing_year", "nint"), ("seating_capacity", "int"), ("fuel_type", "nlc"),
        ("current_odometer", "money"), ("status", "lc"), ("updated_at", "ts")]),
    Table("drivers", "fleet.drivers", "incremental", [
        ("employee_number", "str"), ("license_expiry", "ndate"), ("employment_status", "lc"), ("hire_date", "ndate"),
        ("updated_at", "ts")]),
    Table("driver_attendance", "fleet.driver_attendance", "incremental", [
        ("driver_id", "uuid"), ("work_date", "date"), ("check_in_at", "nts"), ("check_out_at", "nts"),
        ("status", "lc"), ("updated_at", "ts")]),
    # ---------------------------------------------------------------- operations
    Table("trips", "operations.trips", "incremental", [
        ("trip_number", "str"), ("route_id", "uuid"), ("bus_id", "uuid"), ("departure_at", "ts"),
        ("expected_arrival_at", "ts"), ("actual_departure_at", "nts"), ("actual_arrival_at", "nts"),
        ("trip_status", "lc"), ("created_at", "ts"), ("updated_at", "ts")]),
    Table("trip_drivers", "operations.trip_drivers", "incremental", [
        ("trip_id", "uuid"), ("driver_id", "uuid"), ("assignment_role", "lc"), ("updated_at", "ts")]),
    Table("trip_incidents", "operations.trip_incidents", "incremental", [
        ("trip_id", "uuid"), ("incident_type", "lc"), ("delay_minutes", "int"), ("reported_at", "ts"), ("updated_at", "ts")]),
    # ---------------------------------------------------------------- booking
    Table("bookings", "booking.bookings", "incremental", [
        ("booking_number", "str"), ("passenger_id", "uuid"), ("trip_id", "uuid"), ("booking_status", "lc"),
        ("booking_channel", "lc"), ("total_amount", "money"), ("currency", "lc"), ("created_at", "ts"), ("updated_at", "ts")]),
    Table("booking_seats", "booking.booking_seats", "incremental", [
        ("booking_id", "uuid"), ("trip_id", "uuid"), ("bus_id", "uuid"), ("seat_id", "uuid"), ("fare_amount", "money"),
        ("seat_status", "lc"), ("created_at", "ts"), ("updated_at", "ts")]),
    Table("tickets", "booking.tickets", "incremental", [
        ("booking_seat_id", "uuid"), ("ticket_status", "lc"), ("issued_at", "ts"), ("checked_in_at", "nts"), ("updated_at", "ts")]),
    # ---------------------------------------------------------------- finance
    Table("payments", "finance.payments", "incremental", [
        ("booking_id", "uuid"), ("amount", "money"), ("currency", "lc"), ("payment_method", "lc"), ("payment_status", "lc"),
        ("paid_at", "nts"), ("created_at", "ts"), ("updated_at", "ts")]),
    Table("refunds", "finance.refunds", "incremental", [
        ("payment_id", "uuid"), ("amount", "money"), ("currency", "lc"), ("refund_status", "lc"), ("refunded_at", "nts"),
        ("created_at", "ts"), ("updated_at", "ts")]),
    Table("expense_categories", "finance.expense_categories", "full", [("category_code", "lc"), ("category_name", "str")]),
    Table("expenses", "finance.expenses", "incremental", [
        ("expense_reference", "str"), ("category_id", "uuid"), ("bus_id", "nuuid"), ("trip_id", "nuuid"), ("driver_id", "nuuid"),
        ("amount", "money"), ("currency", "lc"), ("expense_date", "date"), ("updated_at", "ts")]),
    # ---------------------------------------------------------------- maintenance
    Table("fuel_transactions", "maintenance.fuel_transactions", "incremental", [
        ("bus_id", "uuid"), ("trip_id", "nuuid"), ("fuel_date", "ts"), ("liters", "dec3"), ("price_per_liter", "dec4"),
        ("total_cost", "money"), ("currency", "lc"), ("odometer", "nmoney"), ("updated_at", "ts")]),
    Table("maintenance_orders", "maintenance.maintenance_orders", "incremental", [
        ("maintenance_number", "str"), ("bus_id", "uuid"), ("maintenance_type", "lc"), ("scheduled_date", "ndate"),
        ("started_at", "nts"), ("completed_at", "nts"), ("odometer", "nmoney"), ("maintenance_cost", "money"),
        ("currency", "lc"), ("status", "lc"), ("updated_at", "ts")]),
    Table("spare_parts", "maintenance.spare_parts", "full", [
        ("part_number", "str"), ("part_name", "str"), ("category", "lc"), ("stock_quantity", "int"),
        ("reorder_level", "int"), ("unit_cost", "money"), ("currency", "lc")]),
    Table("part_usages", "maintenance.part_usages", "full", [
        ("maintenance_order_id", "uuid"), ("spare_part_id", "uuid"), ("quantity", "int"), ("unit_cost", "money")]),
    Table("inspections", "maintenance.inspections", "incremental", [
        ("bus_id", "uuid"), ("inspection_date", "date"), ("inspection_type", "lc"), ("result", "lc"),
        ("odometer", "nmoney"), ("next_due_date", "ndate"), ("updated_at", "ts")]),
    # ---------------------------------------------------------------- tracking (append-only)
    Table("gps_locations", "tracking.gps_locations", "append", [
        ("recorded_at", "ts"), ("bus_id", "uuid"), ("trip_id", "nuuid"), ("latitude", "float"), ("longitude", "float"),
        ("speed_kmh", "float"), ("heading", "float")], cursor="id", id_kind="int"),
]

TABLE_BY_NAME = {t.name: t for t in TABLES}
