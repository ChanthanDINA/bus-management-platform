from datetime import datetime, timedelta
from airflow import DAG
from airflow.operators.bash import BashOperator

with DAG('bmp_daily_warehouse_refresh', start_date=datetime(2026,1,1), schedule='0 2 * * *',
         catchup=False, default_args={'retries':2,'retry_delay':timedelta(minutes=5)},
         tags=['bmp','warehouse']) as dag:
    validate_sources=BashOperator(task_id='validate_source_database',
        bash_command='python /opt/airflow/jobs/validate_sources.py')
    refresh_warehouse=BashOperator(task_id='refresh_warehouse_marts',
        bash_command='python /opt/airflow/jobs/refresh_warehouse.py')
    validate_sources >> refresh_warehouse
