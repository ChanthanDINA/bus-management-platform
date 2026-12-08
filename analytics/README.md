# Analytics and BI

Analytics data lives in ClickHouse database `bmp_analytics`, loaded from PostgreSQL by Airflow every
15 minutes (see the root README, section 3). Connect Power BI, Superset or Metabase to ClickHouse
(`localhost:8123`) and build on the `v_*` views and `trip_daily`. Recommended report pages:

1. Executive overview: trips, bookings, gross revenue, passengers, occupancy.
2. Route performance: daily trips, passenger volume, revenue by route.
3. Fleet utilization: trips per bus, idle fleet, maintenance downtime.
4. Booking funnel: holds, confirmed, cancelled, expired; conversion rate.
5. Service reliability: scheduled vs actual arrival, delay distribution.

Starting points: `v_route_performance_30d` (route performance), `v_revenue_daily` and `v_booking_funnel_daily` (bookings and revenue), `v_fleet_fuel` and `v_maintenance_cost_by_bus` (fleet), `v_trip_facts` (reliability). `queries/operational_kpis.sql` runs against PostgreSQL for real-time operational figures.
