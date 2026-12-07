import uuid
from pydantic import BaseModel, Field
class LoginRequest(BaseModel):
    username: str = Field(min_length=1, max_length=100)
    password: str = Field(min_length=1, max_length=200)
class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
class UserResponse(BaseModel):
    id: uuid.UUID
    username: str
    email: str | None  # stored value; not re-validated (EmailStr rejects reserved domains such as .local)
    full_name: str
    status: str
    roles: list[str]
