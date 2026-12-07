import uuid
from datetime import datetime
from pydantic import BaseModel, Field, model_validator
from app.schemas.common import ORMModel

class TripCreate(BaseModel):
    trip_number: str = Field(min_length=3, max_length=50)
    route_id: uuid.UUID
    bus_id: uuid.UUID
    departure_at: datetime
    expected_arrival_at: datetime
    driver_ids: list[uuid.UUID] = []

    @model_validator(mode="after")
    def validate_times(self):
        if self.departure_at.tzinfo is None or self.expected_arrival_at.tzinfo is None:
            raise ValueError("Trip timestamps must include a timezone")
        if self.expected_arrival_at <= self.departure_at:
            raise ValueError("Expected arrival must be after departure")
        return self

class TripResponse(ORMModel):
    id: uuid.UUID
    trip_number: str
    route_id: uuid.UUID
    bus_id: uuid.UUID
    departure_at: datetime
    expected_arrival_at: datetime
    actual_departure_at: datetime | None
    actual_arrival_at: datetime | None
    trip_status: str
