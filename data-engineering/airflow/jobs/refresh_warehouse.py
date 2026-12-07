import os, psycopg
with psycopg.connect(os.environ['WAREHOUSE_SOURCE_DSN']) as src, psycopg.connect(os.environ['WAREHOUSE_DSN']) as dst:
    with src.cursor() as c: c.execute("SELECT id, trip_number, route_id, bus_id, departure_at, expected_arrival_at FROM operations.trips"); rows=c.fetchall()
    with dst.cursor() as c:
        c.executemany("""INSERT INTO dw.fact_trip (source_trip_id,trip_number,route_id,bus_id,departure_at,expected_arrival_at)
          VALUES (%s,%s,%s,%s,%s,%s) ON CONFLICT (source_trip_id) DO UPDATE SET departure_at=excluded.departure_at,
          expected_arrival_at=excluded.expected_arrival_at""", rows)
    dst.commit()
    print(f"Upserted {len(rows)} trip facts")
