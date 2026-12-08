"""Read-only endpoints for the 10 operational modules.

GET /modules/kpis              headline numbers for every module
GET /modules/datasets          dataset names the caller may read
GET /modules/data/{dataset}    rows of one dataset (e.g. fleet.documents)
"""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.api.deps import require_staff
from app.db.session import get_db
from app.models.identity import User
from app.modules_sql import DATASETS, KPI_SQL

router = APIRouter()


def _roles(user: User) -> set[str]:
    return {ur.role.role_code for ur in user.roles}


@router.get("/kpis")
def kpis(db: Session = Depends(get_db), _: User = Depends(require_staff)) -> dict:
    return dict(db.execute(text(KPI_SQL)).mappings().one())


@router.get("/datasets")
def datasets(user: User = Depends(require_staff)) -> list[str]:
    roles = _roles(user)
    return [name for name, ds in DATASETS.items() if ds.roles is None or roles & set(ds.roles)]


@router.get("/data/{dataset}")
def read_dataset(dataset: str, db: Session = Depends(get_db), user: User = Depends(require_staff)) -> list[dict]:
    ds = DATASETS.get(dataset)
    if ds is None:
        raise HTTPException(status_code=404, detail=f"Unknown dataset '{dataset}'")
    if ds.roles is not None and not _roles(user) & set(ds.roles):
        raise HTTPException(status_code=403, detail="Insufficient permissions for this dataset")
    return [dict(row) for row in db.execute(text(ds.sql)).mappings().all()]
