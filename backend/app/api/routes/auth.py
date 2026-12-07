from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session, joinedload
from app.db.session import get_db
from app.models.identity import User, UserRole
from app.schemas.auth import LoginRequest, TokenResponse, UserResponse
from app.core.security import verify_password, create_access_token
from app.api.deps import get_current_user

router = APIRouter()

@router.post("/login", response_model=TokenResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).options(joinedload(User.roles).joinedload(UserRole.role)).filter(
        User.username == payload.username
    ).first()
    if not user or user.status != "ACTIVE" or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid username or password")
    roles = [item.role.role_code for item in user.roles]
    return TokenResponse(access_token=create_access_token(str(user.id), roles))

@router.get("/me", response_model=UserResponse)
def me(user: User = Depends(get_current_user)):
    return UserResponse(
        id=user.id, username=user.username, email=user.email,
        full_name=user.full_name, status=user.status,
        roles=[item.role.role_code for item in user.roles],
    )
