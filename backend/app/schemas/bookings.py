import uuid
from decimal import Decimal
from pydantic import BaseModel, Field
from app.schemas.common import ORMModel

class BookingCreate(BaseModel):
    passenger_name: str = Field(min_length=2, max_length=200)
    passenger_phone: str | None = Field(default=None, max_length=30)
    passenger_email: str | None = Field(default=None, max_length=255)
    trip_id: uuid.UUID
    seat_id: uuid.UUID
    fare_amount: Decimal = Field(ge=0)
    currency: str = Field(default="USD", pattern="^(USD|KHR)$")
    hold_minutes: int = Field(default=10, ge=1, le=60)

class BookingResponse(BaseModel):
    booking_id: uuid.UUID
    booking_number: str
    booking_status: str
    trip_id: uuid.UUID
    seat_id: uuid.UUID
    seat_allocation_id: uuid.UUID
    hold_expires_at: str
    total_amount: Decimal
    currency: str
