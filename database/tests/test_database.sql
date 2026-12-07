-- Run with psql against bus_management_db after initialization.
DO $$
DECLARE n integer;
BEGIN
  SELECT count(*) INTO n FROM information_schema.schemata
  WHERE schema_name IN ('iam','fleet','network','operations','booking',
    'finance','maintenance','tracking','audit','integration');
  IF n <> 10 THEN RAISE EXCEPTION 'Expected 10 schemas; found %', n; END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_extension WHERE extname='postgis') THEN
    RAISE EXCEPTION 'PostGIS extension is missing';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM finance.exchange_rates
    WHERE base_currency='USD' AND quote_currency='KHR' AND rate=4000) THEN
    RAISE EXCEPTION 'Initial USD/KHR rate missing';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM network.stations WHERE station_code='PPH') THEN
    RAISE EXCEPTION 'Sample Phnom Penh station missing';
  END IF;

  RAISE NOTICE 'BMP database validation passed.';
END $$;

-- Verify GPS partition parent and default partition.
SELECT inhrelid::regclass AS gps_partition
FROM pg_inherits
WHERE inhparent = 'tracking.gps_locations'::regclass;

-- Verify required indexes.
SELECT schemaname, tablename, indexname
FROM pg_indexes
WHERE schemaname IN ('booking','operations','tracking')
ORDER BY schemaname, tablename, indexname;
