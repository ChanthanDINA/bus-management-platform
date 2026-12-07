"""Initial BMP PostgreSQL 17 schema.

Revision ID: 0001_initial
"""
from pathlib import Path
from alembic import op

revision = "0001_initial"
down_revision = None
branch_labels = None
depends_on = None

def upgrade():
    # The SQL file is the canonical schema source. It must be run against an empty DB.
    sql_path = Path(__file__).resolve().parents[2] / "sql" / "001_initial_schema.sql"
    op.get_bind().exec_driver_sql(sql_path.read_text(encoding="utf-8"))

def downgrade():
    # Destructive downgrade intentionally disabled. Restore from backup or rebuild a dev DB.
    raise RuntimeError("Initial schema downgrade is destructive and is intentionally disabled.")
