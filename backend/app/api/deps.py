import uuid
import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session, joinedload
from app.db.session import get_db
from app.models.identity import User, UserRole
from app.core.security import decode_access_token

bearer = HTTPBearer(auto_error=False)

def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer),
    db: Session = Depends(get_db),
) -> User:
    if not credentials:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Authentication required")
    try:
        payload = decode_access_token(credentials.credentials)
        user_id = uuid.UUID(payload["sub"])
    except (jwt.PyJWTError, ValueError, KeyError):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired token")
    user = db.query(User).options(joinedload(User.roles).joinedload(UserRole.role)).filter(
        User.id == user_id, User.status == "ACTIVE"
    ).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User is inactive or missing")
    return user

def require_roles(*allowed_roles: str):
    def checker(user: User = Depends(get_current_user)):
        codes = {ur.role.role_code for ur in user.roles}
        if not codes.intersection(allowed_roles):
            raise HTTPException(status_code=403, detail="Insufficient permissions")
        return user
    return checker


STAFF_ROLES = ("ADMIN", "OPERATOR", "MANAGER", "MAINTENANCE", "DRIVER")


def require_staff(user: User = Depends(get_current_user)) -> User:
    """Operations data is for staff only; passenger accounts use /portal endpoints."""
    if not {ur.role.role_code for ur in user.roles} & set(STAFF_ROLES):
        raise HTTPException(status_code=403, detail="This area is for operations staff")
    return user
