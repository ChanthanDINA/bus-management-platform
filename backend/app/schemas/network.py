import uuid
from decimal import Decimal
from pydantic import BaseModel, Field
from app.schemas.common import ORMModel

class StationCreate(BaseModel):
    station_code: str = Field(min_length=2, max_length=50)
    station_name: str = Field(min_length=2, max_length=150)
    province: str = Field(min_length=2, max_length=100)
    address: str | None = None
    latitude: float | None = Field(default=None, ge=-90, le=90)
    longitude: float | None = Field(default=None, ge=-180, le=180)

class StationResponse(ORMModel):
    id: uuid.UUID
    station_code: str
    station_name: str
    province: str
    address: str | None
    latitude: Decimal | None
    longitude: Decimal | None
    is_active: bool

class RouteCreate(BaseModel):
    route_code: str = Field(min_length=2, max_length=50)
    route_name: str = Field(min_length=2, max_length=150)
    origin_station_id: uuid.UUID
    destination_station_id: uuid.UUID
    distance_km: Decimal | None = Field(default=None, gt=0)
    estimated_duration_minutes: int | None = Field(default=None, gt=0)
    base_fare: Decimal = Field(ge=0)
    currency: str = Field(default="USD", pattern="^(USD|KHR)$")

class RouteResponse(ORMModel):
    id: uuid.UUID
    route_code: str
    route_name: str
    origin_station_id: uuid.UUID
    destination_station_id: uuid.UUID
    distance_km: Decimal | None
    estimated_duration_minutes: int | None
    base_fare: Decimal
    currency: str
    status: str
