"""PostgreSQL (OLTP, system of record) -> ClickHouse (analytics) pipelines.

bmp_clickhouse_incremental   every 15 min  changed rows only (updated_at / id watermarks)
bmp_clickhouse_full_reload   02:00 daily   every table reloaded and swapped atomically (applies deletes)

Both: ensure schema -> load tables in parallel -> rebuild marts -> reconcile row counts.
Connections (set by docker-compose as environment variables):
  bmp_oltp        PostgreSQL, read-only role bmp_etl
  bmp_clickhouse  ClickHouse HTTP interface
"""
from __future__ import annotations

from datetime import timedelta

import pendulum
from airflow.decorators import dag, task
from airflow.hooks.base import BaseHook
from airflow.operators.python import get_current_context

from bmp_etl import ddl, load

LOCAL_TZ = "Asia/Phnom_Penh"


def _pg_dsn() -> str:
    c = BaseHook.get_connection("bmp_oltp")
    return f"host={c.host} port={c.port or 5432} dbname={c.schema} user={c.login} password={c.password} application_name=airflow-bmp-etl"


def _ch():
    c = BaseHook.get_connection("bmp_clickhouse")
    return load.ch_client(c.host, c.port or 8123, c.login or "default", c.password or "")


def _ctx() -> dict:
    context = get_current_context()
    return {"dag_id": context["dag"].dag_id, "run_id": context["run_id"]}


def _pipeline(dag_id: str, schedule: str, full: bool, doc: str):
    @dag(
        dag_id=dag_id,
        schedule=schedule,
        start_date=pendulum.datetime(2026, 1, 1, tz=LOCAL_TZ),
        catchup=False,
        max_active_runs=1,
        is_paused_upon_creation=False,
        dagrun_timeout=timedelta(minutes=50),
        default_args={"owner": "data-engineering", "retries": 2, "retry_delay": timedelta(minutes=1),
                      "execution_timeout": timedelta(minutes=30)},
        tags=["bmp", "clickhouse", "etl"],
        doc_md=doc,
    )
    def pipeline():
        @task
        def ensure_schema() -> int:
            """Create or upgrade ClickHouse tables and views (idempotent)."""
            return ddl.ensure(_ch())

        @task(map_index_template="{{ table_name }}", max_active_tis_per_dagrun=6)
        def load_table(table: str) -> dict:
            get_current_context()["table_name"] = table  # label for the mapped task in the UI
            return load.load_table(table, _pg_dsn(), _ch(), _ctx(), force_full=full)

        @task
        def build_marts() -> int:
            return load.build_marts(_pg_dsn(), _ch(), _ctx())

        @task
        def reconcile(results: list[dict]) -> list[dict]:
            return load.quality_check(list(results), _pg_dsn(), _ch(), _ctx(), strict=full)

        schema = ensure_schema()
        loaded = load_table.expand(table=load.ALL_TABLES)
        marts = build_marts()
        schema >> loaded >> marts >> reconcile(loaded)

    return pipeline()


incremental = _pipeline(
    "bmp_clickhouse_incremental", "*/15 * * * *", full=False,
    doc="Copies rows changed since the last load from PostgreSQL to ClickHouse, then rebuilds marts.")

full_reload = _pipeline(
    "bmp_clickhouse_full_reload", "0 2 * * *", full=True,
    doc="Nightly full copy of every table (also removes rows deleted in PostgreSQL) and strict reconciliation.")
