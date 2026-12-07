from fastapi import APIRouter
from app.api.routes import auth, fleet, network, trips, bookings

api_router = APIRouter()
api_router.include_router(auth.router, prefix="/auth", tags=["Authentication"])
api_router.include_router(fleet.router, prefix="/fleet", tags=["Fleet"])
api_router.include_router(network.router, prefix="/network", tags=["Network"])
api_router.include_router(trips.router, prefix="/trips", tags=["Trips"])
api_router.include_router(bookings.router, prefix="/bookings", tags=["Bookings"])
