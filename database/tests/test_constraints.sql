-- Constraint smoke tests. Runs inside a rolled-back transaction.
BEGIN;
DO $$
DECLARE
  v_route_id uuid;
  v_bus_type_id uuid;
  v_bus_id uuid;
  v_trip_id uuid;
  v_seat_id uuid;
  v_passenger_id uuid;
  v_booking_id uuid;
  v_booking_seat_id uuid;
BEGIN
  SELECT id INTO v_route_id FROM network.routes WHERE route_code='PPH-SRP';
  SELECT id INTO v_bus_type_id FROM fleet.bus_types WHERE type_code='STD';

  INSERT INTO fleet.buses(bus_code,registration_number,bus_type_id,seating_capacity)
  VALUES ('TEST-BUS-01','TEST-2A-0001',v_bus_type_id,2) RETURNING id INTO v_bus_id;

  INSERT INTO fleet.bus_seats(bus_id,seat_number) VALUES (v_bus_id,'A1');
  INSERT INTO fleet.bus_seats(bus_id,seat_number) VALUES (v_bus_id,'A2');
  SELECT id INTO v_seat_id FROM fleet.bus_seats
  WHERE bus_id=v_bus_id AND seat_number='A1';

  INSERT INTO operations.trips(trip_number,route_id,bus_id,departure_at,expected_arrival_at)
  VALUES ('TEST-TRIP-001',v_route_id,v_bus_id,now()+interval '2 days',now()+interval '2 days 6 hours')
  RETURNING id INTO v_trip_id;

  INSERT INTO booking.passengers(full_name)
  VALUES ('Test Passenger') RETURNING id INTO v_passenger_id;

  INSERT INTO booking.bookings(booking_number,passenger_id,trip_id,total_amount,currency)
  VALUES ('TEST-BOOK-001',v_passenger_id,v_trip_id,12,'USD')
  RETURNING id INTO v_booking_id;

  INSERT INTO booking.booking_seats(booking_id,trip_id,bus_id,seat_id,fare_amount)
  VALUES (v_booking_id,v_trip_id,v_bus_id,v_seat_id,12)
  RETURNING id INTO v_booking_seat_id;

  BEGIN
    INSERT INTO booking.booking_seats(booking_id,trip_id,bus_id,seat_id,fare_amount)
    VALUES (v_booking_id,v_trip_id,v_bus_id,v_seat_id,12);
    RAISE EXCEPTION 'Duplicate seat allocation unexpectedly succeeded';
  EXCEPTION WHEN unique_violation THEN
    RAISE NOTICE 'Duplicate seat allocation correctly rejected';
  END;

  BEGIN
    INSERT INTO operations.trips(trip_number,route_id,bus_id,departure_at,expected_arrival_at)
    VALUES ('TEST-TRIP-002',v_route_id,v_bus_id,now()+interval '2 days 1 hour',now()+interval '2 days 7 hours');
    RAISE EXCEPTION 'Overlapping bus trip unexpectedly succeeded';
  EXCEPTION WHEN exclusion_violation THEN
    RAISE NOTICE 'Overlapping bus trip correctly rejected';
  END;
END $$;
ROLLBACK;
