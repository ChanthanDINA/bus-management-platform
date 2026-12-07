from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError
from app.db.session import get_db
from app.api.deps import get_current_user, require_roles
from app.models.operations import Station, Route
from app.schemas.network import StationCreate, StationResponse, RouteCreate, RouteResponse

router = APIRouter()

@router.get("/stations", response_model=list[StationResponse])
def list_stations(db: Session = Depends(get_db), _=Depends(get_current_user)):
    return db.query(Station).filter(Station.is_active.is_(True)).order_by(Station.station_name).all()

@router.post("/stations", response_model=StationResponse, status_code=status.HTTP_201_CREATED)
def create_station(payload: StationCreate, db: Session = Depends(get_db), _=Depends(require_roles("ADMIN","OPERATOR"))):
    data = payload.model_dump()
    row = Station(**data)
    db.add(row)
    db.flush()
    if payload.latitude is not None and payload.longitude is not None:
        db.execute(text("""
            UPDATE network.stations
            SET location = ST_SetSRID(ST_MakePoint(:lon, :lat), 4326)::geography
            WHERE id = :id
        """), {"lon": payload.longitude, "lat": payload.latitude, "id": row.id})
    try:
        db.commit()
        db.refresh(row)
        return row
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="Station code already exists")

@router.get("/routes", response_model=list[RouteResponse])
def list_routes(db: Session = Depends(get_db), _=Depends(get_current_user)):
    return db.query(Route).order_by(Route.route_code).all()

@router.post("/routes", response_model=RouteResponse, status_code=status.HTTP_201_CREATED)
def create_route(payload: RouteCreate, db: Session = Depends(get_db), _=Depends(require_roles("ADMIN","OPERATOR"))):
    row = Route(**payload.model_dump())
    db.add(row)
    try:
        db.commit()
        db.refresh(row)
        return row
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="Route code or station relationship conflicts with existing data")
