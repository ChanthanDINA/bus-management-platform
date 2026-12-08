"""Extract from PostgreSQL, load into ClickHouse, rebuild marts, check quality.

Designed to be called from Airflow tasks but has no Airflow imports, so it can be run and
tested on its own. Every step writes a row to integration.etl_runs in PostgreSQL.
"""
from __future__ import annotations

import logging
from datetime import datetime, timedelta, timezone

import clickhouse_connect
import psycopg

from . import ddl
from .spec import KINDS, TABLE_BY_NAME, TABLES, Table

log = logging.getLogger(__name__)
DB = ddl.DB
BATCH_ROWS = 20_000
# Rows can commit later than their updated_at; incremental extracts also re-read rows changed
# within this window before the previous extract started. Duplicates are harmless:
# ReplacingMergeTree keeps one version per id.
OVERLAP = timedelta(minutes=15)
APPEND_ID_OVERLAP = 1_000
EPOCH_CUTOFF = datetime(1971, 1, 1, tzinfo=timezone.utc)


def ch_client(host: str, port: int, user: str, password: str):
    return clickhouse_connect.get_client(host=host, port=port, username=user, password=password,
                                         settings={"mutations_sync": 1})


# --------------------------------------------------------------------------- run log
def _log_start(pg_dsn: str, ctx: dict, table: str, mode: str, watermark: datetime | None = None) -> int:
    with psycopg.connect(pg_dsn, autocommit=True) as conn:
        return conn.execute(
            """INSERT INTO integration.etl_runs (dag_id, run_id, table_name, load_mode, watermark_from, status)
               VALUES (%s, %s, %s, %s, %s, 'RUNNING') RETURNING id""",
            (ctx["dag_id"], ctx["run_id"], table, mode, watermark)).fetchone()[0]


def _log_end(pg_dsn: str, run_row: int, status: str, rows: int = 0, message: str | None = None,
             watermark: datetime | None = None) -> None:
    with psycopg.connect(pg_dsn, autocommit=True) as conn:
        conn.execute(
            """UPDATE integration.etl_runs SET status = %s, rows_read = %s, message = %s, finished_at = now(),
                      watermark_from = COALESCE(%s, watermark_from) WHERE id = %s""",
            (status, rows, (message or "")[:2000] or None, watermark, run_row))


# --------------------------------------------------------------------------- extract / load
def _select_sql(t: Table, where: str) -> tuple[str, list[str]]:
    id_expr = "id::bigint" if t.id_kind == "int" else "id::text"
    cols = [f"{KINDS[k][1].format(c=c)} AS {c}" for c, k in t.columns]
    version = "updated_at" if t.mode == "incremental" else "now()"
    # Watermarked tables are read in cursor order; reference tables (no updated_at) by id.
    order = t.cursor if t.mode in ("incremental", "append") else "id"
    sql = f"SELECT {id_expr} AS id, {', '.join(cols)}, {version} AS _version FROM {t.source} {where} ORDER BY {order}"
    return sql, ["id", *[c for c, _ in t.columns], "_version"]


def _watermark(client, t: Table):
    value = client.query(f"SELECT max(_version), max(id) FROM {DB}.{t.name}").first_row
    if t.mode == "append":
        return value[1] if value[1] else None
    ts = value[0]
    if ts is None:
        return None
    if ts.tzinfo is None:
        ts = ts.replace(tzinfo=timezone.utc)
    return ts if ts > EPOCH_CUTOFF else None


def _incremental_lower_bound(pg_dsn: str, table: str, watermark: datetime) -> datetime:
    """Read rows changed after min(watermark, previous extract start - OVERLAP).

    Rows newer than the watermark are always needed. The only other rows that can be missing
    are those whose transaction committed after the previous extract began; their updated_at is
    no older than (previous extract start - OVERLAP), assuming transactions finish within OVERLAP.
    """
    with psycopg.connect(pg_dsn) as conn:
        row = conn.execute(
            """SELECT max(started_at) FROM integration.etl_runs
               WHERE table_name = %s AND status = 'SUCCESS' AND load_mode IN ('incremental', 'full')""",
            (table,)).fetchone()
    last_start = row[0] if row else None
    if last_start is None:
        return watermark - OVERLAP
    return min(watermark, last_start - OVERLAP)


def _copy(pg_dsn: str, client, sql: str, params: list, target: str, columns: list[str]) -> int:
    rows = 0
    with psycopg.connect(pg_dsn) as conn:
        conn.execute("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY")
        with conn.cursor(name="bmp_etl_extract") as cur:  # server-side cursor: constant memory
            cur.itersize = BATCH_ROWS
            cur.execute(sql, params)
            while batch := cur.fetchmany(BATCH_ROWS):
                client.insert(f"{DB}.{target}", batch, column_names=columns)
                rows += len(batch)
    return rows


def load_table(name: str, pg_dsn: str, client, ctx: dict, force_full: bool = False) -> dict:
    """Load one table. Returns counts used by the quality check."""
    t = TABLE_BY_NAME[name]
    mode = "full" if force_full or t.mode == "full" else t.mode
    with psycopg.connect(pg_dsn) as conn:
        source_count = conn.execute(f"SELECT count(*) FROM {t.source}").fetchone()[0]

    where, params, watermark = "", [], None
    if mode in ("incremental", "append"):
        watermark = _watermark(client, t)
        if watermark is not None and mode == "incremental":
            where, params = f"WHERE {t.cursor} > %s", [_incremental_lower_bound(pg_dsn, name, watermark)]
        elif watermark is not None:
            where, params = f"WHERE {t.cursor} > %s", [max(0, int(watermark) - APPEND_ID_OVERLAP)]
    run_row = _log_start(pg_dsn, ctx, name, mode, watermark if isinstance(watermark, datetime) else None)
    sql, columns = _select_sql(t, where)
    try:
        if mode == "full":
            stage = f"{name}__stage"
            client.command(f"DROP TABLE IF EXISTS {DB}.{stage}")
            client.command(f"CREATE TABLE {DB}.{stage} AS {DB}.{name}")
            rows = _copy(pg_dsn, client, sql, params, stage, columns)
            client.command(f"EXCHANGE TABLES {DB}.{name} AND {DB}.{stage}")  # atomic swap: readers never see a half load
            client.command(f"DROP TABLE IF EXISTS {DB}.{stage}")
        else:
            rows = _copy(pg_dsn, client, sql, params, name, columns)
        _log_end(pg_dsn, run_row, "SUCCESS", rows)
    except Exception as exc:  # noqa: BLE001 - recorded, then re-raised for Airflow retries
        _log_end(pg_dsn, run_row, "FAILED", message=repr(exc))
        raise
    log.info("%s: %s load, %s rows (source has %s)", name, mode, rows, source_count)
    return {"table": name, "mode": mode, "rows": rows, "source_count": source_count}


# --------------------------------------------------------------------------- marts & checks
def build_marts(pg_dsn: str, client, ctx: dict) -> int:
    run_row = _log_start(pg_dsn, ctx, "trip_daily", "mart")
    try:
        client.command(f"DROP TABLE IF EXISTS {DB}.trip_daily__stage")
        client.command(f"CREATE TABLE {DB}.trip_daily__stage AS {DB}.trip_daily")
        client.command(f"INSERT INTO {DB}.trip_daily__stage {ddl.TRIP_DAILY_SELECT}")
        client.command(f"EXCHANGE TABLES {DB}.trip_daily AND {DB}.trip_daily__stage")
        client.command(f"DROP TABLE IF EXISTS {DB}.trip_daily__stage")
        rows = client.query(f"SELECT count() FROM {DB}.trip_daily").first_row[0]
        _log_end(pg_dsn, run_row, "SUCCESS", rows)
        return rows
    except Exception as exc:  # noqa: BLE001
        _log_end(pg_dsn, run_row, "FAILED", message=repr(exc))
        raise


def quality_check(results: list[dict], pg_dsn: str, client, ctx: dict, strict: bool) -> list[dict]:
    """Every row that existed in PostgreSQL when its extract started must be in ClickHouse.

    strict=True (after a full reload) also requires ClickHouse not to hold extra rows, i.e. deletes
    were applied. Incremental runs only pick up deletes at the nightly full reload.
    """
    run_row = _log_start(pg_dsn, ctx, "_all_tables", "check")
    report, failures = [], []
    with psycopg.connect(pg_dsn) as conn:
        for r in results:
            t = TABLE_BY_NAME[r["table"]]
            pg_now = conn.execute(f"SELECT count(*) FROM {t.source}").fetchone()[0]
            ch_now = client.query(f"SELECT count() FROM {DB}.{t.name} FINAL").first_row[0]
            ok = ch_now >= r["source_count"] and (not strict or ch_now <= pg_now)
            report.append({"table": t.name, "postgres": pg_now, "clickhouse": ch_now, "ok": ok})
            if not ok:
                failures.append(f"{t.name}: postgres={pg_now} (at extract {r['source_count']}) clickhouse={ch_now}")
    for line in report:
        log.info("DQ %-20s postgres=%-8s clickhouse=%-8s %s", line["table"], line["postgres"], line["clickhouse"],
                 "OK" if line["ok"] else "MISMATCH")
    if failures:
        _log_end(pg_dsn, run_row, "FAILED", len(report), "; ".join(failures))
        raise ValueError("Data quality check failed: " + "; ".join(failures))
    _log_end(pg_dsn, run_row, "SUCCESS", len(report), f"{len(report)} tables reconciled")
    return report


ALL_TABLES = [t.name for t in TABLES]
