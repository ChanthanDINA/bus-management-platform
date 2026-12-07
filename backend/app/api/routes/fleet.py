from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError
from app.db.session import get_db
from app.api.deps import get_current_user, require_roles
from app.models.operations import Bus, Driver
from app.schemas.fleet import BusCreate, BusResponse, DriverCreate, DriverResponse

router = APIRouter()

@router.get("/buses", response_model=list[BusResponse])
def list_buses(db: Session = Depends(get_db), _=Depends(get_current_user)):
    return db.query(Bus).order_by(Bus.bus_code).all()

@router.post("/buses", response_model=BusResponse, status_code=status.HTTP_201_CREATED)
def create_bus(payload: BusCreate, db: Session = Depends(get_db), _=Depends(require_roles("ADMIN","OPERATOR"))):
    row = Bus(**payload.model_dump())
    db.add(row)
    try:
        db.commit()
        db.refresh(row)
        return row
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="Bus code, registration, or bus type conflicts with existing data")

@router.get("/drivers", response_model=list[DriverResponse])
def list_drivers(db: Session = Depends(get_db), _=Depends(get_current_user)):
    return db.query(Driver).order_by(Driver.employee_number).all()

@router.post("/drivers", response_model=DriverResponse, status_code=status.HTTP_201_CREATED)
def create_driver(payload: DriverCreate, db: Session = Depends(get_db), _=Depends(require_roles("ADMIN","OPERATOR"))):
    row = Driver(**payload.model_dump())
    db.add(row)
    try:
        db.commit()
        db.refresh(row)
        return row
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="Employee number, license, or user assignment already exists")
