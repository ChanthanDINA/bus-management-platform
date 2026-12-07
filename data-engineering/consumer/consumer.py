import json, os, uuid
from datetime import datetime, timezone
from kafka import KafkaConsumer
import clickhouse_connect

consumer = KafkaConsumer(bootstrap_servers=os.getenv('KAFKA_BOOTSTRAP_SERVERS','kafka:9092'),
    auto_offset_reset='earliest', enable_auto_commit=False, group_id='bmp-clickhouse-sink',
    value_deserializer=lambda b: json.loads(b.decode()) if b else None)
consumer.subscribe(pattern=r'bmp\..*')
ch=clickhouse_connect.get_client(host=os.getenv('CLICKHOUSE_HOST','clickhouse'),port=8123,
    username=os.getenv('CLICKHOUSE_USER','default'),password=os.getenv('CLICKHOUSE_PASSWORD',''))
ch.command('CREATE DATABASE IF NOT EXISTS bmp_raw')
ch.command("""CREATE TABLE IF NOT EXISTS bmp_raw.cdc_events (
 event_id UUID, topic LowCardinality(String), kafka_partition UInt32, kafka_offset UInt64,
 message_key String, payload String, operation LowCardinality(String),
 source_ts_ms Nullable(UInt64), kafka_timestamp DateTime64(3, 'UTC'), ingested_at DateTime64(3, 'UTC')
) ENGINE=MergeTree ORDER BY (topic,kafka_partition,kafka_offset)""")
for msg in consumer:
    if msg.value is None: consumer.commit(); continue
    value=msg.value; source=value.get('source',{})
    ch.insert('bmp_raw.cdc_events', [[str(uuid.uuid4()),msg.topic,msg.partition,msg.offset,
      msg.key.decode() if msg.key else '',json.dumps(value,separators=(',',':')),value.get('op','?'),
      source.get('ts_ms'),msg.timestamp/1000 if msg.timestamp else datetime.now(timezone.utc),datetime.now(timezone.utc)]],
      column_names=['event_id','topic','kafka_partition','kafka_offset','message_key','payload','operation','source_ts_ms','kafka_timestamp','ingested_at'])
    consumer.commit()
