CREATE DATABASE IF NOT EXISTS bmp_raw;
CREATE TABLE IF NOT EXISTS bmp_raw.cdc_events (event_id UUID, topic LowCardinality(String), kafka_partition UInt32, kafka_offset UInt64, message_key String, payload String, operation LowCardinality(String), source_ts_ms Nullable(UInt64), kafka_timestamp DateTime64(3,'UTC'), ingested_at DateTime64(3,'UTC')) ENGINE=MergeTree PARTITION BY toYYYYMM(ingested_at) ORDER BY (topic,kafka_partition,kafka_offset);
CREATE DATABASE IF NOT EXISTS bmp_analytics;
CREATE TABLE IF NOT EXISTS bmp_analytics.trip_daily (service_date Date, route_id String, trip_count UInt64, passengers UInt64, gross_revenue Decimal(16,2), refreshed_at DateTime DEFAULT now()) ENGINE=ReplacingMergeTree(refreshed_at) ORDER BY (service_date,route_id);
