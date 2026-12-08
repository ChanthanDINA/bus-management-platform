export interface Trip {
  id: string;
  trip_number: string;
  route_id: string;
  bus_id: string;
  departure_at: string;
  expected_arrival_at: string;
  actual_departure_at: string | null;
  actual_arrival_at: string | null;
  trip_status: string;
}

export interface Bus {
  id: string;
  bus_code: string;
  registration_number: string;
  bus_type_id: string | null;
  manufacturer: string | null;
  model: string | null;
  manufacturing_year: number | null;
  seating_capacity: number;
  fuel_type: string | null;
  current_odometer: string | number;
  status: string;
}

export interface Driver {
  id: string;
  employee_number: string;
  license_number: string;
  license_expiry: string | null;
  employment_status: string;
  hire_date: string | null;
}

export interface Station {
  id: string;
  station_code: string;
  station_name: string;
  province: string;
  address: string | null;
  latitude: string | number | null;
  longitude: string | number | null;
  is_active: boolean;
}

export interface RouteRecord {
  id: string;
  route_code: string;
  route_name: string;
  origin_station_id: string;
  destination_station_id: string;
  distance_km: string | number | null;
  estimated_duration_minutes: number | null;
  base_fare: string | number;
  currency: string;
  status: string;
}

export interface Booking {
  id: string;
  booking_number: string;
  booking_status: string;
  trip_id: string;
  total_amount: string | number;
  currency: string;
  seat_id: string | null;
  seat_status: string | null;
  hold_expires_at: string | null;
}

export interface CurrentUser {
  id: string;
  username: string;
  email: string | null;
  full_name: string;
  status: string;
  roles: string[];
}

export interface OpsData {
  trips: Trip[];
  buses: Bus[];
  drivers: Driver[];
  stations: Station[];
  routes: RouteRecord[];
}

export type EntityKey = keyof OpsData;
export type ViewId = 'overview' | import('../config/modules').ModuleId;

/** Fast id → record lookups used to show names instead of raw UUIDs. */
export interface Lookups {
  stations: Map<string, Station>;
  routes: Map<string, RouteRecord>;
  buses: Map<string, Bus>;
}
