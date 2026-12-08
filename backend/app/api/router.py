from fastapi import APIRouter
from app.api.routes import auth, fleet, network, trips, bookings, modules, portal

api_router = APIRouter()
api_router.include_router(auth.router, prefix="/auth", tags=["Authentication"])
api_router.include_router(fleet.router, prefix="/fleet", tags=["Fleet"])
api_router.include_router(network.router, prefix="/network", tags=["Network"])
api_router.include_router(trips.router, prefix="/trips", tags=["Trips"])
api_router.include_router(bookings.router, prefix="/bookings", tags=["Bookings"])
api_router.include_router(modules.router, prefix="/modules", tags=["Operational modules"])
api_router.include_router(portal.router, prefix="/portal", tags=["Passenger booking site"])
