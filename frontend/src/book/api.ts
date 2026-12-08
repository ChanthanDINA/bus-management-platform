import { request } from '../lib/api';

export interface Station { id: string; station_code: string; station_name: string; province: string }
export interface RouteInfo {
  id: string; route_name: string; origin_station_id: string; origin_name: string; origin_province: string;
  destination_station_id: string; destination_name: string; destination_province: string;
  base_fare: string; currency: string; distance_km: string; duration_minutes: number;
}
export interface TripSummary {
  id: string; trip_number: string; departure_at: string; expected_arrival_at: string; trip_status: string;
  route_name: string; base_fare: string; currency: string; distance_km: string; duration_minutes: number;
  origin_name: string; origin_province: string; destination_name: string; destination_province: string;
  bus_type_code: string | null; bus_type_name: string | null; seating_capacity: number; seats_available: number;
}
export type SeatStatus = 'available' | 'taken' | 'unavailable';
export interface Seat { id: string; seat_number: string; seat_type: string; status: SeatStatus }
export interface TripDetail extends TripSummary { bookable: boolean; seats: Seat[]; hold_minutes: number }
export interface Profile {
  username: string; passenger_code: string; full_name: string; phone: string | null; email: string | null;
  member_since: string; bookings: number; trips_taken: number; upcoming: number;
}
export interface Traveller {
  id: string; seat_number: string; seat_type: string; traveller_name: string; traveller_phone: string | null;
  seat_status: string; fare_amount: string; ticket_number: string | null; ticket_status: string | null; checked_in_at: string | null;
}
export interface BookingDetail {
  id: string; booking_number: string; booking_status: string; total_amount: string; currency: string;
  expires_at: string | null; created_at: string; trip: TripSummary; travellers: Traveller[];
  payment: { payment_reference: string; payment_method: string; amount: string; payment_status: string; paid_at: string; refunded: string } | null;
  cancellation: { can_cancel: boolean; refund_amount: string; refund_percent: number; message: string };
}
export interface BookingSummary {
  id: string; booking_number: string; booking_status: string; total_amount: string; currency: string; created_at: string;
  expires_at: string | null; trip_number: string; departure_at: string; expected_arrival_at: string; trip_status: string;
  origin_name: string; destination_name: string; seats: number; seat_numbers: string;
}
export interface TravellerInput { seat_id: string; traveller_name: string; traveller_phone?: string }

const post = <T,>(path: string, body?: unknown) => request<T>(path, { method: 'POST', body: body === undefined ? undefined : JSON.stringify(body) });

export const portal = {
  stations: () => request<Station[]>('/portal/stations'),
  routes: () => request<RouteInfo[]>('/portal/routes'),
  search: (origin: string, destination: string, date: string, seats: number) =>
    request<TripSummary[]>(`/portal/trips?origin=${origin}&destination=${destination}&date=${date}&seats=${seats}`),
  trip: (id: string) => request<TripDetail>(`/portal/trips/${id}`),
  login: (username: string, password: string) => post<{ access_token: string }>('/auth/login', { username, password }),
  register: (body: { full_name: string; username: string; password: string; phone: string; email?: string }) =>
    post<{ access_token: string }>('/portal/register', body),
  me: () => request<Profile>('/portal/me'),
  updateMe: (body: { full_name: string; phone: string; email?: string | null }) =>
    request<Profile>('/portal/me', { method: 'PUT', body: JSON.stringify(body) }),
  createBooking: (trip_id: string, travellers: TravellerInput[]) => post<BookingDetail>('/portal/bookings', { trip_id, travellers }),
  pay: (id: string, method: 'KHQR' | 'CARD') => post<BookingDetail>(`/portal/bookings/${id}/pay`, { method }),
  bookings: () => request<BookingSummary[]>('/portal/bookings'),
  booking: (id: string) => request<BookingDetail>(`/portal/bookings/${id}`),
  cancel: (id: string) => post<BookingDetail>(`/portal/bookings/${id}/cancel`),
};
