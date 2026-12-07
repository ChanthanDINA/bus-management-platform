-- Operational KPIs; execute against the operational PostgreSQL database.
SELECT count(*) AS scheduled_trips FROM operations.trips WHERE departure_at::date=current_date;
SELECT status, count(*) AS buses FROM fleet.buses GROUP BY status ORDER BY status;
SELECT booking_status, count(*) AS bookings, sum(total_amount) AS booking_value FROM booking.bookings GROUP BY booking_status ORDER BY booking_status;
