import uuid
from datetime import datetime, timezone, timedelta
from decimal import Decimal
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError, DBAPIError
from app.db.session import get_db
from app.api.deps import get_current_user, require_roles
from app.models.booking import Passenger, Booking
from app.schemas.bookings import BookingCreate, BookingResponse

router = APIRouter()

@router.post("", response_model=BookingResponse, status_code=status.HTTP_201_CREATED)
def create_booking(
    payload: BookingCreate,
    db: Session = Depends(get_db),
    _=Depends(require_roles("ADMIN","OPERATOR")),
):
    try:
        # All operations are one transaction: passenger + booking + seat hold.
        passenger = Passenger(
            full_name=payload.passenger_name,
            phone=payload.passenger_phone,
            email=payload.passenger_email,
        )
        db.add(passenger)
        db.flush()

        booking_number = "BMP-" + uuid.uuid4().hex[:12].upper()
        booking = Booking(
            booking_number=booking_number,
            passenger_id=passenger.id,
            trip_id=payload.trip_id,
            booking_status="PENDING",
            booking_channel="WEB",
            total_amount=payload.fare_amount,
            currency=payload.currency,
            expires_at=datetime.now(timezone.utc) + timedelta(minutes=payload.hold_minutes),
        )
        db.add(booking)
        db.flush()

        allocation_id = db.execute(
            text("""
                SELECT booking.hold_seat(
                    :booking_id, :trip_id, :seat_id, :fare, :hold_minutes
                )
            """),
            {
                "booking_id": booking.id,
                "trip_id": payload.trip_id,
                "seat_id": payload.seat_id,
                "fare": payload.fare_amount,
                "hold_minutes": payload.hold_minutes,
            },
        ).scalar_one()

        db.execute(
            text("""
                INSERT INTO integration.outbox_events
                    (aggregate_type, aggregate_id, event_type, payload)
                VALUES
                    ('BOOKING', :booking_id, 'booking.seat_held',
                     jsonb_build_object(
                       'booking_id', :booking_id::text,
                       'trip_id', :trip_id::text,
                       'seat_id', :seat_id::text,
                       'seat_allocation_id', :allocation_id::text,
                       'booking_number', :booking_number
                     ))
            """),
            {
                "booking_id": booking.id,
                "trip_id": payload.trip_id,
                "seat_id": payload.seat_id,
                "allocation_id": allocation_id,
                "booking_number": booking_number,
            },
        )
        db.commit()
        return BookingResponse(
            booking_id=booking.id,
            booking_number=booking_number,
            booking_status="PENDING",
            trip_id=payload.trip_id,
            seat_id=payload.seat_id,
            seat_allocation_id=allocation_id,
            hold_expires_at=(datetime.now(timezone.utc) + timedelta(minutes=payload.hold_minutes)).isoformat(),
            total_amount=payload.fare_amount,
            currency=payload.currency,
        )
    except (IntegrityError, DBAPIError) as exc:
        db.rollback()
        message = str(getattr(exc, "orig", exc))
        if "duplicate key" in message.lower() or "unique" in message.lower() or "seat" in message.lower():
            raise HTTPException(status_code=409, detail="Seat is no longer available or booking conflicts with an existing allocation")
        raise HTTPException(status_code=409, detail="Booking could not be completed; verify trip, seat, and booking data") from exc

@router.get("/{booking_id}")
def get_booking(
    booking_id: uuid.UUID,
    db: Session = Depends(get_db),
    _=Depends(get_current_user),
):
    row = db.execute(text("""
        SELECT b.id, b.booking_number, b.booking_status, b.trip_id,
               b.total_amount, b.currency, bs.seat_id, bs.seat_status,
               bs.hold_expires_at
        FROM booking.bookings b
        LEFT JOIN booking.booking_seats bs ON bs.booking_id=b.id
        WHERE b.id=:booking_id
    """), {"booking_id": booking_id}).mappings().first()
    if not row:
        raise HTTPException(status_code=404, detail="Booking not found")
    return dict(row)
