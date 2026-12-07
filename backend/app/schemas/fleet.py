import uuid
from datetime import date
from decimal import Decimal
from pydantic import BaseModel, Field
from app.schemas.common import ORMModel

class BusCreate(BaseModel):
    bus_code: str = Field(min_length=2, max_length=50)
    registration_number: str = Field(min_length=2, max_length=50)
    bus_type_id: uuid.UUID | None = None
    manufacturer: str | None = None
    model: str | None = None
    manufacturing_year: int | None = Field(default=None, ge=1950, le=2100)
    seating_capacity: int = Field(gt=0, le=100)
    fuel_type: str | None = None

class BusResponse(ORMModel):
    id: uuid.UUID
    bus_code: str
    registration_number: str
    bus_type_id: uuid.UUID | None
    manufacturer: str | None
    model: str | None
    manufacturing_year: int | None
    seating_capacity: int
    fuel_type: str | None
    current_odometer: Decimal
    status: str

class DriverCreate(BaseModel):
    employee_number: str = Field(min_length=2, max_length=50)
    license_number: str = Field(min_length=2, max_length=100)
    license_expiry: date | None = None
    hire_date: date | None = None
    user_id: uuid.UUID | None = None

class DriverResponse(ORMModel):
    id: uuid.UUID
    employee_number: str
    license_number: str
    license_expiry: date | None
    employment_status: str
    hire_date: date | None
