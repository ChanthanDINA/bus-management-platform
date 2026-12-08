-- =============================================================================
-- 004_passenger_portal.sql
-- Passenger booking site: one booking can hold several seats, each for a named
-- traveller (the booking's own manifest). Idempotent.
-- =============================================================================
BEGIN;
ALTER TABLE booking.booking_seats ADD COLUMN IF NOT EXISTS traveller_name  varchar(200);
ALTER TABLE booking.booking_seats ADD COLUMN IF NOT EXISTS traveller_phone varchar(30);
CREATE INDEX IF NOT EXISTS ix_passengers_user ON booking.passengers (user_id);
CREATE INDEX IF NOT EXISTS ix_bookings_passenger ON booking.bookings (passenger_id, created_at DESC);
COMMIT;
