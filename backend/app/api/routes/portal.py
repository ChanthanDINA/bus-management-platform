"""Passenger booking site API (/api/v1/portal).

Public:   stations, routes, trip search, trip seat map.
Signed in: register, profile, create booking (seat hold), demo payment, my bookings, cancel.

Passengers only ever see their own bookings; seat maps never reveal who holds a seat.
Payment here is a DEMO step: no card or account details are collected or processed.
"""
import json
import re
import uuid
from datetime import date, datetime, timedelta, timezone
from decimal import ROUND_HALF_UP, Decimal
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import text
from sqlalchemy.exc import DBAPIError, IntegrityError
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.security import create_access_token, hash_password
from app.db.session import get_db
from app.models.identity import User

router = APIRouter()
LOCAL_TZ = ZoneInfo("Asia/Phnom_Penh")
MAX_SEATS = 6
BOOKABLE = ("SCHEDULED", "BOARDING")


# --------------------------------------------------------------------------- helpers
def _setting(db: Session, key: str, default: int) -> int:
    value = db.execute(text("SELECT setting_value FROM iam.system_settings WHERE setting_key = :k"), {"k": key}).scalar()
    try:
        return int(value) if value is not None else default
    except ValueError:
        return default


def _passenger_for(db: Session, user: User) -> dict:
    """Return the caller's passenger profile, creating it on first use."""
    row = db.execute(text("SELECT * FROM booking.passengers WHERE user_id = :u"), {"u": user.id}).mappings().first()
    if row:
        return dict(row)
    row = db.execute(text("""
        INSERT INTO booking.passengers (user_id, passenger_code, full_name, phone, email)
        VALUES (:u, :code, :name, :phone, :email) RETURNING *
    """), {"u": user.id, "code": "PAX-W" + uuid.uuid4().hex[:7].upper(), "name": user.full_name,
           "phone": user.phone, "email": user.email}).mappings().one()
    db.commit()
    return dict(row)


def _own_booking(db: Session, passenger_id: uuid.UUID, booking_id: uuid.UUID, lock: bool = False) -> dict:
    sql = "SELECT * FROM booking.bookings WHERE id = :b AND passenger_id = :p" + (" FOR UPDATE" if lock else "")
    row = db.execute(text(sql), {"b": booking_id, "p": passenger_id}).mappings().first()
    if not row:
        raise HTTPException(status_code=404, detail="Booking not found")
    return dict(row)


def _expire_stale(db: Session, passenger_id: uuid.UUID) -> None:
    """Pending bookings whose seat hold has lapsed become EXPIRED and release their seats."""
    expired = db.execute(text("""
        UPDATE booking.bookings SET booking_status = 'EXPIRED'
        WHERE passenger_id = :p AND booking_status = 'PENDING' AND expires_at <= now()
        RETURNING id
    """), {"p": passenger_id}).scalars().all()
    if expired:
        db.execute(text("UPDATE booking.booking_seats SET seat_status = 'EXPIRED' WHERE booking_id = ANY(:ids) AND seat_status = 'HELD'"),
                   {"ids": list(expired)})
    db.commit()


def _outbox(db: Session, booking_id: uuid.UUID, event: str, payload: dict) -> None:
    db.execute(text("""
        INSERT INTO integration.outbox_events (aggregate_type, aggregate_id, event_type, payload)
        VALUES ('BOOKING', :id, :event, CAST(:payload AS jsonb))
    """), {"id": booking_id, "event": event, "payload": json.dumps(payload, default=str)})


def _audit(db: Session, user: User, action: str, booking_id: uuid.UUID, new_values: dict) -> None:
    db.execute(text("""
        INSERT INTO audit.activity_logs (user_id, action, entity_type, entity_id, new_values)
        VALUES (:u, :a, 'BOOKING', :id, CAST(:nv AS jsonb))
    """), {"u": user.id, "a": action, "id": booking_id, "nv": json.dumps(new_values, default=str)})


def _cancellation_terms(db: Session, booking: dict, departure_at: datetime, paid: Decimal) -> dict:
    cutoff_h = _setting(db, "booking.cancellation_cutoff_h", 6)
    percent = _setting(db, "booking.refund_percent", 80)
    now = datetime.now(timezone.utc)
    if booking["booking_status"] not in ("PENDING", "CONFIRMED"):
        return {"can_cancel": False, "refund_amount": "0.00", "refund_percent": 0, "message": "This booking can no longer be changed."}
    if departure_at <= now:
        return {"can_cancel": False, "refund_amount": "0.00", "refund_percent": 0, "message": "The bus has already departed."}
    if booking["booking_status"] == "PENDING" or paid == 0:
        return {"can_cancel": True, "refund_amount": "0.00", "refund_percent": 0, "message": "Not paid yet, so nothing to refund. Your seats will be released."}
    if departure_at - now >= timedelta(hours=cutoff_h):
        amount = (paid * Decimal(percent) / 100).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
        return {"can_cancel": True, "refund_amount": str(amount), "refund_percent": percent,
                "message": f"Cancel up to {cutoff_h} hours before departure for a refund of {percent}% of the fare."}
    return {"can_cancel": True, "refund_amount": "0.00", "refund_percent": 0,
            "message": f"Less than {cutoff_h} hours before departure: cancellation is allowed but not refundable."}


TRIP_SELECT = """
SELECT t.id, t.trip_number, t.departure_at, t.expected_arrival_at, t.trip_status,
       r.route_name, r.base_fare, r.currency, r.distance_km, r.estimated_duration_minutes AS duration_minutes,
       o.station_name AS origin_name, o.province AS origin_province,
       ds.station_name AS destination_name, ds.province AS destination_province,
       bt.type_code AS bus_type_code, bt.type_name AS bus_type_name, b.seating_capacity,
       b.seating_capacity - (SELECT count(*) FROM booking.booking_seats bs WHERE bs.trip_id = t.id
                             AND (bs.seat_status = 'CONFIRMED' OR (bs.seat_status = 'HELD' AND bs.hold_expires_at > now()))) AS seats_available
FROM operations.trips t
JOIN network.routes r ON r.id = t.route_id
JOIN network.stations o ON o.id = r.origin_station_id
JOIN network.stations ds ON ds.id = r.destination_station_id
JOIN fleet.buses b ON b.id = t.bus_id
LEFT JOIN fleet.bus_types bt ON bt.id = b.bus_type_id
"""


# --------------------------------------------------------------------------- public
@router.get("/stations")
def stations(db: Session = Depends(get_db)) -> list[dict]:
    return [dict(r) for r in db.execute(text("""
        SELECT DISTINCT s.id, s.station_code, s.station_name, s.province
        FROM network.stations s
        JOIN network.routes r ON s.id IN (r.origin_station_id, r.destination_station_id) AND r.status = 'ACTIVE'
        WHERE s.is_active ORDER BY s.station_name
    """)).mappings()]


@router.get("/routes")
def routes(db: Session = Depends(get_db)) -> list[dict]:
    return [dict(r) for r in db.execute(text("""
        SELECT r.id, r.route_name, r.origin_station_id, o.station_name AS origin_name, o.province AS origin_province,
               r.destination_station_id, ds.station_name AS destination_name, ds.province AS destination_province,
               r.base_fare, r.currency, r.distance_km, r.estimated_duration_minutes AS duration_minutes
        FROM network.routes r
        JOIN network.stations o ON o.id = r.origin_station_id
        JOIN network.stations ds ON ds.id = r.destination_station_id
        WHERE r.status = 'ACTIVE' ORDER BY r.route_name
    """)).mappings()]


@router.get("/trips")
def search_trips(
    origin: uuid.UUID,
    destination: uuid.UUID,
    travel_date: date = Query(alias="date"),
    seats: int = Query(1, ge=1, le=MAX_SEATS),
    db: Session = Depends(get_db),
) -> list[dict]:
    start = datetime.combine(travel_date, datetime.min.time(), LOCAL_TZ)
    rows = db.execute(text(TRIP_SELECT + """
        WHERE r.origin_station_id = :o AND r.destination_station_id = :d
          AND t.departure_at >= GREATEST(:start, now() + interval '10 minutes') AND t.departure_at < :end
          AND t.trip_status IN ('SCHEDULED', 'BOARDING')
        ORDER BY t.departure_at
    """), {"o": origin, "d": destination, "start": start, "end": start + timedelta(days=1)}).mappings()
    return [dict(r) for r in rows if r["seats_available"] >= seats]


@router.get("/trips/{trip_id}")
def trip_detail(trip_id: uuid.UUID, db: Session = Depends(get_db)) -> dict:
    trip = db.execute(text(TRIP_SELECT + " WHERE t.id = :id"), {"id": trip_id}).mappings().first()
    if not trip:
        raise HTTPException(status_code=404, detail="Trip not found")
    seats = db.execute(text("""
        SELECT s.id, s.seat_number, s.seat_type,
               CASE WHEN NOT s.is_active OR s.seat_type = 'CREW' THEN 'unavailable'
                    WHEN EXISTS (SELECT 1 FROM booking.booking_seats bs WHERE bs.trip_id = :t AND bs.seat_id = s.id
                                 AND (bs.seat_status = 'CONFIRMED' OR (bs.seat_status = 'HELD' AND bs.hold_expires_at > now())))
                    THEN 'taken' ELSE 'available' END AS status
        FROM fleet.bus_seats s JOIN operations.trips t ON t.bus_id = s.bus_id
        WHERE t.id = :t ORDER BY length(s.seat_number), s.seat_number
    """), {"t": trip_id}).mappings()
    bookable = trip["trip_status"] in BOOKABLE and trip["departure_at"] > datetime.now(timezone.utc) + timedelta(minutes=10)
    return {**dict(trip), "bookable": bookable, "seats": [dict(s) for s in seats],
            "hold_minutes": _setting(db, "booking.hold_minutes", 10)}


# --------------------------------------------------------------------------- account
def _clean_email(v: str | None) -> str | None:
    v = (v or "").strip() or None
    if v and not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", v):
        raise ValueError("Enter a valid email address")
    return v


class RegisterIn(BaseModel):
    full_name: str = Field(min_length=2, max_length=200)
    username: str = Field(min_length=3, max_length=50)
    password: str = Field(min_length=8, max_length=200)
    phone: str = Field(min_length=6, max_length=30)
    email: str | None = Field(default=None, max_length=255)

    @field_validator("username")
    @classmethod
    def _username(cls, v: str) -> str:
        if not re.fullmatch(r"[A-Za-z0-9._-]+", v):
            raise ValueError("Use letters, numbers, dots, dashes or underscores only")
        return v.lower()

    @field_validator("email")
    @classmethod
    def _email(cls, v: str | None) -> str | None:
        return _clean_email(v)


@router.post("/register", status_code=status.HTTP_201_CREATED)
def register(payload: RegisterIn, db: Session = Depends(get_db)) -> dict:
    try:
        user_id = db.execute(text("""
            INSERT INTO iam.users (username, email, password_hash, full_name, phone, status)
            VALUES (:username, :email, :hash, :name, :phone, 'ACTIVE') RETURNING id
        """), {"username": payload.username, "email": payload.email, "hash": hash_password(payload.password),
               "name": payload.full_name.strip(), "phone": payload.phone.strip()}).scalar_one()
        db.execute(text("""
            INSERT INTO iam.user_roles (user_id, role_id) SELECT :u, id FROM iam.roles WHERE role_code = 'PASSENGER'
        """), {"u": user_id})
        db.execute(text("""
            INSERT INTO booking.passengers (user_id, passenger_code, full_name, phone, email)
            VALUES (:u, :code, :name, :phone, :email)
        """), {"u": user_id, "code": "PAX-W" + uuid.uuid4().hex[:7].upper(), "name": payload.full_name.strip(),
               "phone": payload.phone.strip(), "email": payload.email})
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="That username or email is already registered")
    return {"access_token": create_access_token(str(user_id), ["PASSENGER"]), "token_type": "bearer"}


class ProfileIn(BaseModel):
    full_name: str = Field(min_length=2, max_length=200)
    phone: str = Field(min_length=6, max_length=30)
    email: str | None = Field(default=None, max_length=255)

    @field_validator("email")
    @classmethod
    def _email(cls, v: str | None) -> str | None:
        return _clean_email(v)


@router.get("/me")
def me(db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
    p = _passenger_for(db, user)
    stats = db.execute(text("""
        SELECT count(*) FILTER (WHERE b.booking_status IN ('CONFIRMED', 'COMPLETED')) AS bookings,
               count(*) FILTER (WHERE b.booking_status = 'COMPLETED') AS trips_taken,
               count(*) FILTER (WHERE b.booking_status IN ('CONFIRMED', 'PENDING') AND t.departure_at > now()) AS upcoming
        FROM booking.bookings b JOIN operations.trips t ON t.id = b.trip_id WHERE b.passenger_id = :p
    """), {"p": p["id"]}).mappings().one()
    return {"username": user.username, "passenger_code": p["passenger_code"], "full_name": p["full_name"],
            "phone": p["phone"], "email": p["email"], "member_since": p["created_at"], **dict(stats)}


@router.put("/me")
def update_me(payload: ProfileIn, db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
    p = _passenger_for(db, user)
    try:
        db.execute(text("UPDATE booking.passengers SET full_name = :n, phone = :ph, email = :e WHERE id = :id"),
                   {"n": payload.full_name.strip(), "ph": payload.phone.strip(), "e": payload.email, "id": p["id"]})
        db.execute(text("UPDATE iam.users SET full_name = :n, phone = :ph, email = :e WHERE id = :id"),
                   {"n": payload.full_name.strip(), "ph": payload.phone.strip(), "e": payload.email, "id": user.id})
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="That email is already used by another account")
    return me(db, user)


# --------------------------------------------------------------------------- bookings
class TravellerIn(BaseModel):
    seat_id: uuid.UUID
    traveller_name: str = Field(min_length=2, max_length=200)
    traveller_phone: str | None = Field(default=None, max_length=30)


class BookingIn(BaseModel):
    trip_id: uuid.UUID
    travellers: list[TravellerIn] = Field(min_length=1, max_length=MAX_SEATS)


class PaymentIn(BaseModel):
    method: str = Field(pattern="^(KHQR|CARD)$")


@router.post("/bookings", status_code=status.HTTP_201_CREATED)
def create_booking(payload: BookingIn, db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
    if len({t.seat_id for t in payload.travellers}) != len(payload.travellers):
        raise HTTPException(status_code=422, detail="Each traveller needs a different seat")
    p = _passenger_for(db, user)
    trip = db.execute(text("SELECT t.id, r.base_fare, r.currency FROM operations.trips t JOIN network.routes r ON r.id = t.route_id WHERE t.id = :t"),
                      {"t": payload.trip_id}).mappings().first()
    if not trip:
        raise HTTPException(status_code=404, detail="Trip not found")
    hold = _setting(db, "booking.hold_minutes", 10)
    fare: Decimal = trip["base_fare"]
    booking_id = uuid.uuid4()
    number = "BMP-" + uuid.uuid4().hex[:10].upper()
    try:
        db.execute(text("""
            INSERT INTO booking.bookings (id, booking_number, passenger_id, trip_id, booking_status, booking_channel, total_amount, currency, expires_at)
            VALUES (:id, :num, :p, :t, 'PENDING', 'WEB', :total, :cur, now() + make_interval(mins => :hold))
        """), {"id": booking_id, "num": number, "p": p["id"], "t": trip["id"], "total": fare * len(payload.travellers),
               "cur": trip["currency"], "hold": hold})
        for t in payload.travellers:
            allocation = db.execute(text("SELECT booking.hold_seat(:b, :t, :s, :fare, :hold)"),
                                    {"b": booking_id, "t": trip["id"], "s": t.seat_id, "fare": fare, "hold": hold}).scalar_one()
            db.execute(text("UPDATE booking.booking_seats SET traveller_name = :n, traveller_phone = :ph WHERE id = :id"),
                       {"n": t.traveller_name.strip(), "ph": (t.traveller_phone or "").strip() or None, "id": allocation})
        _outbox(db, booking_id, "booking.seat_held", {"booking_number": number, "seats": len(payload.travellers)})
        db.commit()
    except (IntegrityError, DBAPIError) as exc:
        db.rollback()
        msg = str(getattr(exc, "orig", exc)).lower()
        if "not bookable" in msg:
            raise HTTPException(status_code=409, detail="This departure is no longer open for booking")
        raise HTTPException(status_code=409, detail="One of the selected seats was just taken. Please choose another seat.")
    return booking_detail(booking_id, db, user)


@router.post("/bookings/{booking_id}/pay")
def pay(booking_id: uuid.UUID, payload: PaymentIn, db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
    """DEMO payment: marks the booking paid. No card or account details are collected."""
    p = _passenger_for(db, user)
    b = _own_booking(db, p["id"], booking_id, lock=True)
    if b["booking_status"] != "PENDING":
        raise HTTPException(status_code=409, detail=f"This booking is {b['booking_status'].lower()} and cannot be paid")
    if b["expires_at"] is None or b["expires_at"] <= datetime.now(timezone.utc):
        db.execute(text("UPDATE booking.bookings SET booking_status = 'EXPIRED' WHERE id = :b"), {"b": booking_id})
        db.execute(text("UPDATE booking.booking_seats SET seat_status = 'EXPIRED' WHERE booking_id = :b AND seat_status = 'HELD'"), {"b": booking_id})
        db.commit()
        raise HTTPException(status_code=409, detail="Your seat hold expired. Please choose your seats again.")
    now = datetime.now(timezone.utc)
    db.execute(text("""
        INSERT INTO finance.payments (payment_reference, booking_id, amount, currency, payment_method, payment_status, provider_reference, paid_at)
        VALUES (:ref, :b, :amt, :cur, :m, 'SUCCESS', :prov, :now)
    """), {"ref": "PAY-" + uuid.uuid4().hex[:12].upper(), "b": booking_id, "amt": b["total_amount"], "cur": b["currency"],
           "m": payload.method, "prov": "DEMO-" + uuid.uuid4().hex[:10].upper(), "now": now})
    db.execute(text("UPDATE booking.bookings SET booking_status = 'CONFIRMED', expires_at = NULL WHERE id = :b"), {"b": booking_id})
    db.execute(text("UPDATE booking.booking_seats SET seat_status = 'CONFIRMED', hold_expires_at = NULL WHERE booking_id = :b AND seat_status = 'HELD'"),
               {"b": booking_id})
    db.execute(text("""
        INSERT INTO booking.tickets (ticket_number, booking_seat_id, ticket_status, issued_at)
        SELECT 'TKT-' || upper(substr(md5(bs.id::text || clock_timestamp()::text), 1, 10)), bs.id, 'ISSUED', :now
        FROM booking.booking_seats bs WHERE bs.booking_id = :b AND bs.seat_status = 'CONFIRMED'
        ON CONFLICT (booking_seat_id) DO NOTHING
    """), {"b": booking_id, "now": now})
    _outbox(db, booking_id, "booking.confirmed", {"booking_number": b["booking_number"], "amount": b["total_amount"]})
    _audit(db, user, "BOOKING_CONFIRMED", booking_id, {"booking_status": "CONFIRMED", "method": payload.method})
    db.commit()
    return booking_detail(booking_id, db, user)


@router.get("/bookings")
def my_bookings(db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> list[dict]:
    p = _passenger_for(db, user)
    _expire_stale(db, p["id"])
    return [dict(r) for r in db.execute(text("""
        SELECT b.id, b.booking_number, b.booking_status, b.total_amount, b.currency, b.created_at, b.expires_at,
               t.trip_number, t.departure_at, t.expected_arrival_at, t.trip_status,
               o.station_name AS origin_name, ds.station_name AS destination_name,
               (SELECT count(*) FROM booking.booking_seats bs WHERE bs.booking_id = b.id) AS seats,
               (SELECT string_agg(s.seat_number, ', ' ORDER BY length(s.seat_number), s.seat_number)
                  FROM booking.booking_seats bs JOIN fleet.bus_seats s ON s.id = bs.seat_id WHERE bs.booking_id = b.id) AS seat_numbers
        FROM booking.bookings b
        JOIN operations.trips t ON t.id = b.trip_id
        JOIN network.routes r ON r.id = t.route_id
        JOIN network.stations o ON o.id = r.origin_station_id
        JOIN network.stations ds ON ds.id = r.destination_station_id
        WHERE b.passenger_id = :p
        ORDER BY t.departure_at DESC
    """), {"p": p["id"]}).mappings()]


@router.get("/bookings/{booking_id}")
def booking_detail(booking_id: uuid.UUID, db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
    p = _passenger_for(db, user)
    b = _own_booking(db, p["id"], booking_id)
    trip = db.execute(text(TRIP_SELECT + " WHERE t.id = :id"), {"id": b["trip_id"]}).mappings().one()
    travellers = db.execute(text("""
        SELECT bs.id, s.seat_number, s.seat_type, COALESCE(bs.traveller_name, :fallback) AS traveller_name, bs.traveller_phone,
               bs.seat_status, bs.fare_amount, tk.ticket_number, tk.ticket_status, tk.checked_in_at
        FROM booking.booking_seats bs
        JOIN fleet.bus_seats s ON s.id = bs.seat_id
        LEFT JOIN booking.tickets tk ON tk.booking_seat_id = bs.id
        WHERE bs.booking_id = :b ORDER BY length(s.seat_number), s.seat_number
    """), {"b": booking_id, "fallback": p["full_name"]}).mappings().all()
    payment = db.execute(text("""
        SELECT p.payment_reference, p.payment_method, p.amount, p.payment_status, p.paid_at,
               COALESCE((SELECT sum(amount) FROM finance.refunds rf WHERE rf.payment_id = p.id AND rf.refund_status = 'SUCCESS'), 0) AS refunded
        FROM finance.payments p WHERE p.booking_id = :b ORDER BY p.created_at DESC LIMIT 1
    """), {"b": booking_id}).mappings().first()
    paid = Decimal(payment["amount"]) - Decimal(payment["refunded"]) if payment and payment["payment_status"] != "FAILED" else Decimal(0)
    return {**b, "trip": dict(trip), "travellers": [dict(t) for t in travellers],
            "payment": dict(payment) if payment else None,
            "cancellation": _cancellation_terms(db, b, trip["departure_at"], paid)}


@router.post("/bookings/{booking_id}/cancel")
def cancel(booking_id: uuid.UUID, db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
    p = _passenger_for(db, user)
    b = _own_booking(db, p["id"], booking_id, lock=True)
    current = booking_detail(booking_id, db, user)
    terms = current["cancellation"]
    if not terms["can_cancel"]:
        raise HTTPException(status_code=409, detail=terms["message"])
    refund = Decimal(terms["refund_amount"])
    payment = db.execute(text("SELECT id, amount FROM finance.payments WHERE booking_id = :b AND payment_status = 'SUCCESS' ORDER BY created_at DESC LIMIT 1"),
                         {"b": booking_id}).mappings().first()
    if payment and refund > 0:
        db.execute(text("""
            INSERT INTO finance.refunds (payment_id, refund_reference, amount, currency, refund_status, refunded_at)
            VALUES (:pid, :ref, :amt, :cur, 'SUCCESS', now())
        """), {"pid": payment["id"], "ref": "RF-" + uuid.uuid4().hex[:10].upper(), "amt": refund, "cur": b["currency"]})
        db.execute(text("UPDATE finance.payments SET payment_status = :s WHERE id = :id"),
                   {"s": "REFUNDED" if refund >= payment["amount"] else "PARTIALLY_REFUNDED", "id": payment["id"]})
    db.execute(text("UPDATE booking.bookings SET booking_status = 'CANCELLED', expires_at = NULL WHERE id = :b"), {"b": booking_id})
    db.execute(text("UPDATE booking.booking_seats SET seat_status = 'CANCELLED', hold_expires_at = NULL WHERE booking_id = :b AND seat_status IN ('HELD', 'CONFIRMED')"),
               {"b": booking_id})
    db.execute(text("""
        UPDATE booking.tickets SET ticket_status = :s
        WHERE booking_seat_id IN (SELECT id FROM booking.booking_seats WHERE booking_id = :b) AND ticket_status = 'ISSUED'
    """), {"s": "REFUNDED" if refund > 0 else "CANCELLED", "b": booking_id})
    _outbox(db, booking_id, "booking.cancelled", {"booking_number": b["booking_number"], "refund": refund})
    _audit(db, user, "BOOKING_CANCELLED", booking_id, {"booking_status": "CANCELLED", "refund": refund})
    db.commit()
    return booking_detail(booking_id, db, user)
