import uuid
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError
from sqlalchemy import text
from app.db.session import get_db
from app.api.deps import get_current_user, require_roles
from app.models.operations import Trip, TripDriver, Bus
from app.models.operations import Driver
from app.schemas.trips import TripCreate, TripResponse

router = APIRouter()

@router.get("", response_model=list[TripResponse])
def list_trips(db: Session = Depends(get_db), _=Depends(get_current_user)):
    return db.query(Trip).order_by(Trip.departure_at.desc()).limit(500).all()

@router.post("", response_model=TripResponse, status_code=status.HTTP_201_CREATED)
def create_trip(payload: TripCreate, db: Session = Depends(get_db), _=Depends(require_roles("ADMIN","OPERATOR"))):
    bus = db.query(Bus).filter(Bus.id == payload.bus_id).with_for_update().first()
    if not bus:
        raise HTTPException(status_code=404, detail="Bus not found")
    if bus.status in ("UNDER_MAINTENANCE", "RETIRED", "IN_SERVICE"):
        raise HTTPException(status_code=409, detail=f"Bus is not dispatchable: {bus.status}")
    drivers = []
    if payload.driver_ids:
        drivers = db.query(Driver).filter(Driver.id.in_(payload.driver_ids)).all()
        if len(drivers) != len(set(payload.driver_ids)):
            raise HTTPException(status_code=422, detail="One or more drivers do not exist")
        if any(d.employment_status != "ACTIVE" for d in drivers):
            raise HTTPException(status_code=409, detail="An assigned driver is not active")
    row = Trip(
        trip_number=payload.trip_number,
        route_id=payload.route_id,
        bus_id=payload.bus_id,
        departure_at=payload.departure_at,
        expected_arrival_at=payload.expected_arrival_at,
    )
    db.add(row)
    try:
        db.flush()
        for index, driver in enumerate(drivers):
            assignment_role = "PRIMARY" if index == 0 else "SECONDARY"
            db.add(TripDriver(
                trip_id=row.id,
                driver_id=driver.id,
                assignment_role=assignment_role,
            ))
            db.execute(text("""
                INSERT INTO operations.driver_assignments
                    (trip_id, driver_id, duty_period, assignment_role)
                VALUES
                    (:trip_id, :driver_id,
                     tstzrange(:start_at, :end_at, '[)'), :assignment_role)
            """), {
                "trip_id": row.id,
                "driver_id": driver.id,
                "start_at": payload.departure_at,
                "end_at": payload.expected_arrival_at,
                "assignment_role": assignment_role,
            })
        db.commit()
        db.refresh(row)
        return row
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(status_code=409, detail="Trip conflicts with an existing bus schedule or violates a database constraint") from exc
