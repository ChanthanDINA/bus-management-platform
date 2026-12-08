FROM apache/airflow:2.10.4-python3.11
# Install against Airflow's published constraints so provider versions stay compatible.
COPY requirements.txt /requirements.txt
RUN pip install --no-cache-dir "apache-airflow==2.10.4" -r /requirements.txt \
      --constraint "https://raw.githubusercontent.com/apache/airflow/constraints-2.10.4/constraints-3.11.txt"
COPY include /opt/airflow/include
ENV PYTHONPATH=/opt/airflow/include
