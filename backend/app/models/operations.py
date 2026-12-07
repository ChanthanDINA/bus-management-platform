import uuid
from datetime import datetime, date
from decimal import Decimal
from sqlalchemy import String, Integer, Numeric, Boolean, DateTime, Date, ForeignKey, CheckConstraint, UniqueConstraint, Text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column
from app.db.session import Base

class BusType(Base):
    __tablename__ = "bus_types"
    __table_args__ = {"schema": "fleet"}
    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True)
    type_code: Mapped[str] = mapped_column(String(30))
    type_name: Mapped[str] = mapped_column(String(100))
    default_capacity: Mapped[int] = mapped_column(Integer)

class Bus(Base):
    __tablename__ = "buses"
    __table_args__ = {"schema": "fleet"}
    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    bus_code: Mapped[str] = mapped_column(String(50), unique=True)
    registration_number: Mapped[str] = mapped_column(String(50), unique=True)
    bus_type_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("fleet.bus_types.id"))
    manufacturer: Mapped[str | None] = mapped_column(String(100))
    model: Mapped[str | None] = mapped_column(String(100))
    manufacturing_year: Mapped[int | None] = mapped_column(Integer)
    seating_capacity: Mapped[int] = mapped_column(Integer)
    fuel_type: Mapped[str | None] = mapped_column(String(30))
    current_odometer: Mapped[Decimal] = mapped_column(Numeric(14,2), default=0)
    status: Mapped[str] = mapped_column(String(30), default="AVAILABLE")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))

class BusSeat(Base):
    __tablename__ = "bus_seats"
    __table_args__ = {"schema": "fleet"}
    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True)
    bus_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("fleet.buses.id"))
    seat_number: Mapped[str] = mapped_column(String(20))
    seat_type: Mapped[str] = mapped_column(String(30))
    is_active: Mapped[bool] = mapped_column(Boolean)

class Driver(Base):
    __tablename__ = "drivers"
    __table_args__ = {"schema": "fleet"}
    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("iam.users.id"))
    employee_number: Mapped[str] = mapped_column(String(50), unique=True)
    license_number: Mapped[str] = mapped_column(String(100), unique=True)
    license_expiry: Mapped[date | None] = mapped_column(Date)
    employment_status: Mapped[str] = mapped_column(String(20), default="ACTIVE")
    hire_date: Mapped[date | None] = mapped_column(Date)

class Station(Base):
    __tablename__ = "stations"
    __table_args__ = {"schema": "network"}
    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    station_code: Mapped[str] = mapped_column(String(50), unique=True)
    station_name: Mapped[str] = mapped_column(String(150))
    province: Mapped[str] = mapped_column(String(100))
    address: Mapped[str | None] = mapped_column(Text)
    latitude: Mapped[Decimal | None] = mapped_column(Numeric(10,7))
    longitude: Mapped[Decimal | None] = mapped_column(Numeric(10,7))
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)

class Route(Base):
    __tablename__ = "routes"
    __table_args__ = {"schema": "network"}
    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    route_code: Mapped[str] = mapped_column(String(50), unique=True)
    route_name: Mapped[str] = mapped_column(String(150))
    origin_station_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("network.stations.id"))
    destination_station_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("network.stations.id"))
    distance_km: Mapped[Decimal | None] = mapped_column(Numeric(10,2))
    estimated_duration_minutes: Mapped[int | None] = mapped_column(Integer)
    base_fare: Mapped[Decimal] = mapped_column(Numeric(18,2))
    currency: Mapped[str] = mapped_column(String(3), default="USD")
    status: Mapped[str] = mapped_column(String(20), default="ACTIVE")

class RouteStop(Base):
    __tablename__ = "route_stops"
    __table_args__ = {"schema": "network"}
    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    route_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("network.routes.id"))
    station_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("network.stations.id"))
    stop_sequence: Mapped[int] = mapped_column(Integer)

class Trip(Base):
    __tablename__ = "trips"
    __table_args__ = {"schema": "operations"}
    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    trip_number: Mapped[str] = mapped_column(String(50), unique=True)
    route_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("network.routes.id"))
    bus_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("fleet.buses.id"))
    departure_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    expected_arrival_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    actual_departure_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    actual_arrival_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    trip_status: Mapped[str] = mapped_column(String(30), default="SCHEDULED")
    notes: Mapped[str | None] = mapped_column(Text)

class TripDriver(Base):
    __tablename__ = "trip_drivers"
    __table_args__ = {"schema": "operations"}
    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    trip_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("operations.trips.id"))
    driver_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("fleet.drivers.id"))
    assignment_role: Mapped[str] = mapped_column(String(20), default="PRIMARY")
