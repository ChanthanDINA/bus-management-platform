import os
import sys
from sqlalchemy import create_engine, text
from pwdlib import PasswordHash

db_url = os.environ["DATABASE_URL"]
username = os.environ.get("ADMIN_USERNAME", "bmpadmin")
email = os.environ.get("ADMIN_EMAIL", "admin@bmp.local")
full_name = os.environ.get("ADMIN_FULL_NAME", "BMP System Administrator")
password = os.environ.get("ADMIN_PASSWORD")
if not password or len(password) < 12:
    sys.exit("Set ADMIN_PASSWORD to a value with at least 12 characters.")

engine = create_engine(db_url)
hasher = PasswordHash.recommended()
with engine.begin() as conn:
    role_id = conn.execute(text("SELECT id FROM iam.roles WHERE role_code='ADMIN'")).scalar_one()
    user_id = conn.execute(text("""
        INSERT INTO iam.users(username,email,password_hash,full_name,status)
        VALUES (:username,:email,:password_hash,:full_name,'ACTIVE')
        ON CONFLICT (username) DO UPDATE SET
          email=EXCLUDED.email,
          password_hash=EXCLUDED.password_hash,
          full_name=EXCLUDED.full_name,
          status='ACTIVE'
        RETURNING id
    """), {
        "username": username, "email": email,
        "password_hash": hasher.hash(password), "full_name": full_name
    }).scalar_one()
    conn.execute(text("""
        INSERT INTO iam.user_roles(user_id,role_id)
        VALUES (:user_id,:role_id)
        ON CONFLICT DO NOTHING
    """), {"user_id": user_id, "role_id": role_id})
print(f"Admin user provisioned: {username}")
