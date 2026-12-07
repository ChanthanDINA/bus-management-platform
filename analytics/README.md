# Analytics and BI

Connect Power BI Desktop to PostgreSQL database `bus_management_db` and use schema `dw` after applying `data-warehouse/postgresql/001_warehouse.sql`. Recommended report pages:

1. Executive overview: trips, bookings, gross revenue, passengers, occupancy.
2. Route performance: daily trips, passenger volume, revenue by route.
3. Fleet utilization: trips per bus, idle fleet, maintenance downtime.
4. Booking funnel: holds, confirmed, cancelled, expired; conversion rate.
5. Service reliability: scheduled vs actual arrival, delay distribution.

`dw.vw_route_daily_performance` and `dw.vw_fleet_utilization` are starter marts. The operational booking API does not yet expose payment settlement or actual arrival events, so those metrics remain incomplete until those workflows are implemented.
