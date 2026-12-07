import os, psycopg
with psycopg.connect(os.environ['WAREHOUSE_SOURCE_DSN']) as conn:
    with conn.cursor() as cur:
        cur.execute("SELECT count(*) FROM operations.trips")
        print(f"Source trips available: {cur.fetchone()[0]}")
