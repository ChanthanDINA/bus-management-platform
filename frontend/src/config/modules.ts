import {
  BusFront, CalendarClock, CalendarDays, CircleDollarSign, ClipboardCheck, FileWarning, Fuel, Gauge, MapPin, Navigation,
  Receipt, Route, ShieldCheck, Ticket, TrendingUp, Users, UserCheck, Wallet, Wrench, type LucideIcon,
} from 'lucide-react';
import type { ColSpec } from '../lib/columns';

export type ModuleId =
  | 'fleet' | 'drivers' | 'routes' | 'trips' | 'bookings'
  | 'maintenance' | 'expenses' | 'tracking' | 'finance' | 'admin';

export type Kpis = Record<string, number | string | null>;

export interface KpiSpec {
  key: string;
  label: string;
  icon: LucideIcon;
  format?: 'number' | 'money' | 'percent';
  hint?: (k: Kpis) => string;
  /** Highlight the hint in amber when the value is above zero. */
  warnWhenPositive?: boolean;
}

export interface TabSpec {
  id: string;
  label: string;
  dataset: string;
  description: string;
  columns: ColSpec[];
  titleKey: string;
  subtitleKey?: string;
}

export interface ModuleSpec {
  id: ModuleId;
  number: number;
  label: string;
  short: string;
  icon: LucideIcon;
  group: string;
  description: string;
  kpis: KpiSpec[];
  tabs: TabSpec[];
  /** KPI shown as an attention badge in the sidebar when above zero. */
  badgeKpi?: string;
}

const v = (k: Kpis, key: string) => Number(k[key] ?? 0);

export const MODULES: ModuleSpec[] = [
  // 1 ---------------------------------------------------------------------------
  {
    id: 'fleet', number: 1, label: 'Fleet Management', short: 'Fleet', icon: BusFront, group: 'Fleet & staff',
    description: 'Buses, types and capacity, fuel consumption, statutory documents and vehicle assignment',
    badgeKpi: 'fleet_docs_attention',
    kpis: [
      { key: 'fleet_total', label: 'Buses in fleet', icon: BusFront, hint: (k) => `${v(k, 'fleet_available')} available now` },
      { key: 'fleet_in_service', label: 'In service', icon: Navigation, hint: () => 'Assigned or on the road' },
      { key: 'fleet_maintenance', label: 'In workshop', icon: Wrench, hint: () => 'Under maintenance' },
      { key: 'fleet_docs_attention', label: 'Documents due', icon: FileWarning, warnWhenPositive: true, hint: () => 'Expired or expiring within 30 days' },
    ],
    tabs: [
      {
        id: 'buses', label: 'Buses', dataset: 'fleet.buses', titleKey: 'bus_code', subtitleKey: 'registration_number',
        description: 'Registration, identification, type, capacity and current status of every vehicle',
        columns: [
          { key: 'bus_code', header: 'Bus', type: 'code' }, { key: 'registration_number', header: 'Plate', type: 'code' },
          { key: 'type_name', header: 'Type' }, { key: 'make_model', header: 'Make & model' },
          { key: 'manufacturing_year', header: 'Year', type: 'number' }, { key: 'seating_capacity', header: 'Seats', type: 'number' },
          { key: 'current_odometer', header: 'Odometer', type: 'km' }, { key: 'insurance_expiry', header: 'Insurance expiry', type: 'date' },
          { key: 'registration_expiry', header: 'Registration expiry', type: 'date' }, { key: 'status', header: 'Status', type: 'status' },
        ],
      },
      {
        id: 'types', label: 'Types & capacity', dataset: 'fleet.types', titleKey: 'type_name',
        description: 'Bus categories, their default capacity and how many vehicles of each type you run',
        columns: [
          { key: 'type_code', header: 'Code', type: 'code' }, { key: 'type_name', header: 'Type', type: 'strong' },
          { key: 'description', header: 'Description', type: 'muted' }, { key: 'default_capacity', header: 'Default capacity', type: 'number' },
          { key: 'bus_count', header: 'Buses', type: 'number' }, { key: 'total_seats', header: 'Total seats', type: 'number' },
        ],
      },
      {
        id: 'fuel', label: 'Fuel consumption', dataset: 'fleet.fuel', titleKey: 'bus_code',
        description: 'Litres, cost and efficiency per vehicle, based on fuel transactions and distance driven',
        columns: [
          { key: 'bus_code', header: 'Bus', type: 'code' }, { key: 'refuels', header: 'Refuels', type: 'number' },
          { key: 'liters', header: 'Litres', type: 'litres' }, { key: 'distance_km', header: 'Distance', type: 'km' },
          { key: 'l_per_100km', header: 'L / 100 km', type: 'decimal' }, { key: 'fuel_cost', header: 'Fuel cost', type: 'money' },
          { key: 'cost_per_km', header: 'Cost / km', type: 'decimal' }, { key: 'last_refuel', header: 'Last refuel', type: 'datetime' },
        ],
      },
      {
        id: 'documents', label: 'Insurance & registration', dataset: 'fleet.documents', titleKey: 'document_number', subtitleKey: 'bus_code',
        description: 'Insurance, registration and permit documents, soonest expiry first',
        columns: [
          { key: 'bus_code', header: 'Bus', type: 'code' }, { key: 'document_type', header: 'Document', type: 'status' },
          { key: 'document_number', header: 'Number', type: 'code' }, { key: 'provider', header: 'Issuer' },
          { key: 'issued_date', header: 'Issued', type: 'date' }, { key: 'expiry_date', header: 'Expires', type: 'date' },
          { key: 'days_left', header: 'Days left', type: 'days' }, { key: 'document_status', header: 'Status', type: 'status' },
        ],
      },
      {
        id: 'assignments', label: 'Vehicle assignment', dataset: 'fleet.assignments', titleKey: 'trip_number', subtitleKey: 'bus_code',
        description: 'Which bus is assigned to which trip, from today onwards',
        columns: [
          { key: 'bus_code', header: 'Bus', type: 'code' }, { key: 'trip_number', header: 'Trip', type: 'code' },
          { key: 'route_name', header: 'Route' }, { key: 'driver', header: 'Driver' },
          { key: 'departure_at', header: 'Departure', type: 'datetime' }, { key: 'expected_arrival_at', header: 'Arrival', type: 'datetime' },
          { key: 'trip_status', header: 'Status', type: 'status' },
        ],
      },
    ],
  },
  // 2 ---------------------------------------------------------------------------
  {
    id: 'drivers', number: 2, label: 'Driver & Staff Management', short: 'Drivers & staff', icon: Users, group: 'Fleet & staff',
    description: 'Driver profiles, licences, employment, assignments, attendance and performance',
    badgeKpi: 'drivers_licence_attention',
    kpis: [
      { key: 'drivers_active', label: 'Active drivers', icon: Users, hint: () => 'Currently employed' },
      { key: 'drivers_on_duty', label: 'On duty today', icon: UserCheck, hint: (k) => `${v(k, 'drivers_absent')} absent or on leave` },
      { key: 'drivers_licence_attention', label: 'Licences due', icon: FileWarning, warnWhenPositive: true, hint: () => 'Expired or expiring within 60 days' },
      { key: 'trips_on_time_pct', label: 'On-time departures', icon: Gauge, format: 'percent', hint: () => 'Completed trips, last 7 days' },
    ],
    tabs: [
      {
        id: 'profiles', label: 'Driver profiles', dataset: 'drivers.profiles', titleKey: 'full_name', subtitleKey: 'employee_number',
        description: 'Contact details, employment information and trip history for each driver',
        columns: [
          { key: 'full_name', header: 'Name', type: 'strong' }, { key: 'employee_number', header: 'Employee no.', type: 'code' },
          { key: 'phone', header: 'Phone' }, { key: 'hire_date', header: 'Hired', type: 'date' },
          { key: 'tenure_years', header: 'Tenure (yrs)', type: 'number' }, { key: 'trips_completed', header: 'Trips', type: 'number' },
          { key: 'last_trip', header: 'Last trip', type: 'datetime' }, { key: 'employment_status', header: 'Employment', type: 'status' },
        ],
      },
      {
        id: 'licences', label: 'Driving licences', dataset: 'drivers.licences', titleKey: 'full_name', subtitleKey: 'license_number',
        description: 'Licence numbers and expiry, soonest expiry first',
        columns: [
          { key: 'full_name', header: 'Driver', type: 'strong' }, { key: 'employee_number', header: 'Employee no.', type: 'code' },
          { key: 'license_number', header: 'Licence', type: 'code' }, { key: 'license_expiry', header: 'Expires', type: 'date' },
          { key: 'days_left', header: 'Days left', type: 'days' }, { key: 'licence_status', header: 'Licence', type: 'status' },
          { key: 'employment_status', header: 'Employment', type: 'status' },
        ],
      },
      {
        id: 'assignments', label: 'Driver assignment', dataset: 'drivers.assignments', titleKey: 'trip_number', subtitleKey: 'driver',
        description: 'Driver-to-trip assignments with their role on the trip',
        columns: [
          { key: 'driver', header: 'Driver', type: 'strong' }, { key: 'assignment_role', header: 'Role', type: 'status' },
          { key: 'trip_number', header: 'Trip', type: 'code' }, { key: 'route_name', header: 'Route' }, { key: 'bus_code', header: 'Bus', type: 'code' },
          { key: 'departure_at', header: 'Departure', type: 'datetime' }, { key: 'trip_status', header: 'Trip status', type: 'status' },
        ],
      },
      {
        id: 'attendance', label: 'Attendance', dataset: 'drivers.attendance', titleKey: 'driver', subtitleKey: 'work_date',
        description: 'Daily check-in and check-out for the last two weeks',
        columns: [
          { key: 'work_date', header: 'Date', type: 'date' }, { key: 'driver', header: 'Driver', type: 'strong' },
          { key: 'check_in_at', header: 'Check-in', type: 'datetime' }, { key: 'check_out_at', header: 'Check-out', type: 'datetime' },
          { key: 'hours_worked', header: 'Hours', type: 'hours' }, { key: 'status', header: 'Status', type: 'status' },
          { key: 'notes', header: 'Notes', type: 'muted' },
        ],
      },
      {
        id: 'performance', label: 'Performance', dataset: 'drivers.performance', titleKey: 'full_name',
        description: 'Punctuality, incidents and attendance rate per driver',
        columns: [
          { key: 'full_name', header: 'Driver', type: 'strong' }, { key: 'trips_completed', header: 'Trips', type: 'number' },
          { key: 'on_time_pct', header: 'On time', type: 'progress' }, { key: 'avg_delay_min', header: 'Avg delay', type: 'minutes' },
          { key: 'incidents', header: 'Incidents', type: 'number' }, { key: 'attendance_pct', header: 'Attendance', type: 'percent' },
          { key: 'late_days', header: 'Late days', type: 'number' },
        ],
      },
    ],
  },
  // 3 ---------------------------------------------------------------------------
  {
    id: 'routes', number: 3, label: 'Route Management', short: 'Routes', icon: Route, group: 'Network',
    description: 'Route master data, origins and destinations, stops, distance, duration and pricing',
    kpis: [
      { key: 'routes_active', label: 'Active routes', icon: Route, hint: () => 'Open for scheduling' },
      { key: 'routes_stations', label: 'Stations', icon: MapPin, hint: () => 'Active terminals and stops' },
      { key: 'routes_avg_distance', label: 'Avg route length', icon: Navigation, hint: () => 'Kilometres' },
      { key: 'routes_avg_fare', label: 'Avg base fare', icon: Ticket, format: 'money', hint: () => 'USD routes' },
    ],
    tabs: [
      {
        id: 'routes', label: 'Routes', dataset: 'routes.routes', titleKey: 'route_name', subtitleKey: 'route_code',
        description: 'Origin and destination, distance, duration, fare and activity for each route',
        columns: [
          { key: 'route_code', header: 'Code', type: 'code' }, { key: 'route_name', header: 'Route', type: 'strong' },
          { key: 'origin', header: 'Origin' }, { key: 'destination', header: 'Destination' },
          { key: 'distance_km', header: 'Distance', type: 'km' }, { key: 'estimated_duration_minutes', header: 'Duration', type: 'minutes' },
          { key: 'base_fare', header: 'Base fare', type: 'money' }, { key: 'stops', header: 'Stops', type: 'number' },
          { key: 'trips_30d', header: 'Trips (30d)', type: 'number' }, { key: 'status', header: 'Status', type: 'status' },
        ],
      },
      {
        id: 'stops', label: 'Bus stops', dataset: 'routes.stops', titleKey: 'station_name', subtitleKey: 'route_name',
        description: 'Stop sequence along each route with arrival and departure offsets',
        columns: [
          { key: 'route_code', header: 'Route', type: 'code' }, { key: 'stop_sequence', header: 'Seq', type: 'number' },
          { key: 'station_name', header: 'Stop', type: 'strong' }, { key: 'province', header: 'Province' },
          { key: 'arrival_offset_minutes', header: 'Arrives after', type: 'minutes' }, { key: 'departure_offset_minutes', header: 'Departs after', type: 'minutes' },
        ],
      },
      {
        id: 'stations', label: 'Stations', dataset: 'routes.stations', titleKey: 'station_name', subtitleKey: 'station_code',
        description: 'Terminals and stops with location',
        columns: [
          { key: 'station_code', header: 'Code', type: 'code' }, { key: 'station_name', header: 'Station', type: 'strong' },
          { key: 'province', header: 'Province' }, { key: 'address', header: 'Address', type: 'muted' },
          { key: 'latitude', header: 'Lat', type: 'decimal' }, { key: 'longitude', header: 'Lon', type: 'decimal' },
          { key: 'routes_served', header: 'Routes', type: 'number' }, { key: 'status', header: 'Status', type: 'status' },
        ],
      },
      {
        id: 'pricing', label: 'Ticket pricing', dataset: 'routes.pricing', titleKey: 'route_name', subtitleKey: 'route_code',
        description: 'Base fares, fare per kilometre, riel equivalent and average fare actually paid',
        columns: [
          { key: 'route_code', header: 'Code', type: 'code' }, { key: 'route_name', header: 'Route', type: 'strong' },
          { key: 'distance_km', header: 'Distance', type: 'km' }, { key: 'base_fare', header: 'Base fare', type: 'money' },
          { key: 'fare_per_km', header: 'Fare / km', type: 'decimal' }, { key: 'fare_khr', header: 'Fare (KHR)', type: 'number' },
          { key: 'avg_paid_fare', header: 'Avg paid (30d)', type: 'money' }, { key: 'bookings_30d', header: 'Bookings (30d)', type: 'number' },
        ],
      },
    ],
  },
  // 4 ---------------------------------------------------------------------------
  {
    id: 'trips', number: 4, label: 'Trip & Scheduling Management', short: 'Trips & scheduling', icon: CalendarDays, group: 'Operations',
    description: 'Trip planning, schedules, bus and driver assignment, status, delays and cancellations',
    kpis: [
      { key: 'trips_today', label: 'Trips today', icon: CalendarDays, hint: (k) => `${v(k, 'trips_upcoming')} upcoming in total` },
      { key: 'trips_in_progress', label: 'On the road', icon: Navigation, hint: () => 'In progress right now' },
      { key: 'trips_on_time_pct', label: 'On-time departures', icon: Gauge, format: 'percent', hint: () => 'Last 7 days' },
      { key: 'trips_cancelled_7d', label: 'Cancelled', icon: CalendarClock, warnWhenPositive: true, hint: () => 'Last 7 days' },
    ],
    tabs: [
      {
        id: 'schedule', label: 'Departure schedule', dataset: 'trips.schedule', titleKey: 'trip_number', subtitleKey: 'route_name',
        description: 'Upcoming and current departures with assigned bus, driver and load',
        columns: [
          { key: 'departure_at', header: 'Departure', type: 'datetime' }, { key: 'expected_arrival_at', header: 'Arrival', type: 'datetime' },
          { key: 'trip_number', header: 'Trip', type: 'code' }, { key: 'route_name', header: 'Route' },
          { key: 'bus_code', header: 'Bus', type: 'code' }, { key: 'driver', header: 'Driver' },
          { key: 'seats_booked', header: 'Booked', type: 'number' }, { key: 'seating_capacity', header: 'Seats', type: 'number' },
          { key: 'trip_status', header: 'Status', type: 'status' },
        ],
      },
      {
        id: 'trips', label: 'All trips', dataset: 'trips.trips', titleKey: 'trip_number', subtitleKey: 'route_name',
        description: 'Trip plan versus actual times, with delay and load, most recent first',
        columns: [
          { key: 'trip_number', header: 'Trip', type: 'code' }, { key: 'route_name', header: 'Route' },
          { key: 'bus_code', header: 'Bus', type: 'code' }, { key: 'driver', header: 'Driver' },
          { key: 'departure_at', header: 'Planned dep.', type: 'datetime' }, { key: 'actual_departure_at', header: 'Actual dep.', type: 'datetime' },
          { key: 'delay_min', header: 'Delay', type: 'minutes' }, { key: 'seats_booked', header: 'Booked', type: 'number' },
          { key: 'trip_status', header: 'Status', type: 'status' },
        ],
      },
      {
        id: 'incidents', label: 'Delays & cancellations', dataset: 'trips.incidents', titleKey: 'trip_number', subtitleKey: 'incident_type',
        description: 'Reported delays, breakdowns and cancellations with their reasons',
        columns: [
          { key: 'reported_at', header: 'Reported', type: 'datetime' }, { key: 'trip_number', header: 'Trip', type: 'code' },
          { key: 'route_name', header: 'Route' }, { key: 'incident_type', header: 'Type', type: 'status' },
          { key: 'delay_minutes', header: 'Delay', type: 'minutes' }, { key: 'reason', header: 'Reason' },
          { key: 'trip_status', header: 'Trip status', type: 'status' },
        ],
      },
    ],
  },
  // 5 ---------------------------------------------------------------------------
  {
    id: 'bookings', number: 5, label: 'Passenger & Booking Management', short: 'Passengers & bookings', icon: Ticket, group: 'Operations',
    description: 'Passenger profiles, ticket booking, seat selection, cancellations and manifests',
    kpis: [
      { key: 'bookings_today', label: 'Bookings today', icon: Ticket, hint: () => 'Created since midnight' },
      { key: 'bookings_upcoming_seats', label: 'Seats sold ahead', icon: CalendarClock, hint: () => 'Held or confirmed, future trips' },
      { key: 'bookings_cancelled_7d', label: 'Cancellations', icon: Receipt, hint: () => 'Last 7 days' },
      { key: 'bookings_passengers', label: 'Passengers', icon: Users, hint: () => 'Registered profiles' },
    ],
    tabs: [
      {
        id: 'bookings', label: 'Bookings', dataset: 'bookings.bookings', titleKey: 'booking_number', subtitleKey: 'passenger',
        description: 'Latest 1,000 bookings with seat, channel and status',
        columns: [
          { key: 'booking_number', header: 'Booking', type: 'code' }, { key: 'passenger', header: 'Passenger', type: 'strong' },
          { key: 'trip_number', header: 'Trip', type: 'code' }, { key: 'route_name', header: 'Route' },
          { key: 'departure_at', header: 'Departure', type: 'datetime' }, { key: 'seat_number', header: 'Seat', type: 'code' },
          { key: 'booking_channel', header: 'Channel', type: 'status' }, { key: 'total_amount', header: 'Amount', type: 'money' },
          { key: 'booking_status', header: 'Status', type: 'status' },
        ],
      },
      {
        id: 'passengers', label: 'Passengers', dataset: 'bookings.passengers', titleKey: 'full_name', subtitleKey: 'passenger_code',
        description: 'Passenger profiles with booking history and net spend',
        columns: [
          { key: 'passenger_code', header: 'Code', type: 'code' }, { key: 'full_name', header: 'Name', type: 'strong' },
          { key: 'phone', header: 'Phone' }, { key: 'email', header: 'Email', type: 'muted' },
          { key: 'bookings', header: 'Bookings', type: 'number' }, { key: 'trips_travelled', header: 'Trips', type: 'number' },
          { key: 'net_spend', header: 'Net spend', type: 'money' }, { key: 'last_travel', header: 'Last travel', type: 'datetime' },
        ],
      },
      {
        id: 'seats', label: 'Seat availability', dataset: 'bookings.seats', titleKey: 'trip_number', subtitleKey: 'route_name',
        description: 'Seats held, confirmed and still available on each upcoming trip',
        columns: [
          { key: 'departure_at', header: 'Departure', type: 'datetime' }, { key: 'trip_number', header: 'Trip', type: 'code' },
          { key: 'route_name', header: 'Route' }, { key: 'bus_code', header: 'Bus', type: 'code' },
          { key: 'confirmed', header: 'Confirmed', type: 'number' }, { key: 'held', header: 'Held', type: 'number' },
          { key: 'available', header: 'Available', type: 'number' }, { key: 'occupancy_pct', header: 'Occupancy', type: 'progress' },
        ],
      },
      {
        id: 'cancellations', label: 'Cancellations', dataset: 'bookings.cancellations', titleKey: 'booking_number', subtitleKey: 'passenger',
        description: 'Cancelled bookings with reason and refund outcome',
        columns: [
          { key: 'booking_number', header: 'Booking', type: 'code' }, { key: 'passenger', header: 'Passenger', type: 'strong' },
          { key: 'trip_number', header: 'Trip', type: 'code' }, { key: 'departure_at', header: 'Departure', type: 'datetime' },
          { key: 'reason', header: 'Reason' }, { key: 'paid', header: 'Paid', type: 'money' },
          { key: 'refunded', header: 'Refunded', type: 'money' }, { key: 'refund_status', header: 'Refund', type: 'status' },
        ],
      },
      {
        id: 'manifest', label: 'Passenger manifest', dataset: 'bookings.manifest', titleKey: 'passenger', subtitleKey: 'trip_number',
        description: 'Passengers by seat for trips departing in the next 48 hours (and those under way)',
        columns: [
          { key: 'trip_number', header: 'Trip', type: 'code' }, { key: 'departure_at', header: 'Departure', type: 'datetime' },
          { key: 'seat_number', header: 'Seat', type: 'code' }, { key: 'passenger', header: 'Passenger', type: 'strong' },
          { key: 'phone', header: 'Phone' }, { key: 'ticket_number', header: 'Ticket', type: 'code' },
          { key: 'ticket_status', header: 'Ticket', type: 'status' }, { key: 'checked_in_at', header: 'Checked in', type: 'datetime' },
        ],
      },
    ],
  },
  // 6 ---------------------------------------------------------------------------
  {
    id: 'maintenance', number: 6, label: 'Maintenance Management', short: 'Maintenance', icon: Wrench, group: 'Fleet & staff',
    description: 'Preventive maintenance, repair history, spare parts, costs and vehicle inspections',
    badgeKpi: 'maint_low_stock',
    kpis: [
      { key: 'maint_open', label: 'Open work orders', icon: ClipboardCheck, hint: () => 'Scheduled, not yet started' },
      { key: 'maint_in_progress', label: 'In the workshop', icon: Wrench, hint: () => 'Work in progress' },
      { key: 'maint_low_stock', label: 'Parts to reorder', icon: FileWarning, warnWhenPositive: true, hint: () => 'At or below reorder level' },
      { key: 'maint_cost_30d', label: 'Maintenance cost', icon: Receipt, format: 'money', hint: () => 'Last 30 days, incl. parts' },
    ],
    tabs: [
      {
        id: 'orders', label: 'Work orders', dataset: 'maintenance.orders', titleKey: 'maintenance_number', subtitleKey: 'bus_code',
        description: 'All maintenance work orders, active ones first',
        columns: [
          { key: 'maintenance_number', header: 'Order', type: 'code' }, { key: 'bus_code', header: 'Bus', type: 'code' },
          { key: 'maintenance_type', header: 'Type', type: 'status' }, { key: 'description', header: 'Work' },
          { key: 'scheduled_date', header: 'Scheduled', type: 'date' }, { key: 'completed_at', header: 'Completed', type: 'datetime' },
          { key: 'total_cost', header: 'Cost', type: 'money' }, { key: 'status', header: 'Status', type: 'status' },
        ],
      },
      {
        id: 'preventive', label: 'Preventive schedule', dataset: 'maintenance.preventive', titleKey: 'bus_code',
        description: 'Distance-based service plan: last service, next due odometer and kilometres remaining',
        columns: [
          { key: 'bus_code', header: 'Bus', type: 'code' }, { key: 'current_odometer', header: 'Odometer', type: 'km' },
          { key: 'last_service', header: 'Last service', type: 'datetime' }, { key: 'next_due_odometer', header: 'Next due at', type: 'km' },
          { key: 'km_remaining', header: 'Remaining', type: 'km' }, { key: 'next_scheduled', header: 'Booked for', type: 'date' },
          { key: 'service_status', header: 'Status', type: 'status' },
        ],
      },
      {
        id: 'history', label: 'Repair history', dataset: 'maintenance.history', titleKey: 'maintenance_number', subtitleKey: 'bus_code',
        description: 'Completed work with parts used and total cost',
        columns: [
          { key: 'completed_at', header: 'Completed', type: 'datetime' }, { key: 'maintenance_number', header: 'Order', type: 'code' },
          { key: 'bus_code', header: 'Bus', type: 'code' }, { key: 'maintenance_type', header: 'Type', type: 'status' },
          { key: 'description', header: 'Work' }, { key: 'parts_used', header: 'Parts', type: 'muted' },
          { key: 'total_cost', header: 'Cost', type: 'money' },
        ],
      },
      {
        id: 'parts', label: 'Spare parts', dataset: 'maintenance.parts', titleKey: 'part_name', subtitleKey: 'part_number',
        description: 'Stock levels, reorder points and usage; items needing reorder first',
        columns: [
          { key: 'part_number', header: 'Part no.', type: 'code' }, { key: 'part_name', header: 'Part', type: 'strong' },
          { key: 'category', header: 'Category' }, { key: 'stock_quantity', header: 'In stock', type: 'number' },
          { key: 'reorder_level', header: 'Reorder at', type: 'number' }, { key: 'used_90d', header: 'Used (90d)', type: 'number' },
          { key: 'unit_cost', header: 'Unit cost', type: 'money' }, { key: 'stock_value', header: 'Stock value', type: 'money' },
          { key: 'stock_status', header: 'Stock', type: 'status' },
        ],
      },
      {
        id: 'costs', label: 'Maintenance costs', dataset: 'maintenance.costs', titleKey: 'bus_code',
        description: 'Service and parts cost per vehicle',
        columns: [
          { key: 'bus_code', header: 'Bus', type: 'code' }, { key: 'orders', header: 'Orders', type: 'number' },
          { key: 'service_cost', header: 'Service', type: 'money' }, { key: 'parts_cost', header: 'Parts', type: 'money' },
          { key: 'total_cost', header: 'Total', type: 'money' }, { key: 'last_completed', header: 'Last completed', type: 'datetime' },
        ],
      },
      {
        id: 'inspections', label: 'Inspections', dataset: 'maintenance.inspections', titleKey: 'bus_code', subtitleKey: 'inspection_type',
        description: 'Daily walk-around and regulatory inspections with results',
        columns: [
          { key: 'inspection_date', header: 'Date', type: 'date' }, { key: 'bus_code', header: 'Bus', type: 'code' },
          { key: 'inspection_type', header: 'Type', type: 'status' }, { key: 'inspector_name', header: 'Inspector' },
          { key: 'result', header: 'Result', type: 'status' }, { key: 'next_due_date', header: 'Next due', type: 'date' },
          { key: 'notes', header: 'Notes', type: 'muted' },
        ],
      },
    ],
  },
  // 7 ---------------------------------------------------------------------------
  {
    id: 'expenses', number: 7, label: 'Fuel & Expense Management', short: 'Fuel & expenses', icon: Fuel, group: 'Finance',
    description: 'Fuel transactions and consumption, driver expenses, toll fees and operational costs',
    kpis: [
      { key: 'exp_fuel_cost_30d', label: 'Fuel spend', icon: Fuel, format: 'money', hint: (k) => `${Math.round(v(k, 'exp_fuel_liters_30d')).toLocaleString('en-US')} L, last 30 days` },
      { key: 'exp_tolls_30d', label: 'Toll fees', icon: Route, format: 'money', hint: () => 'Last 30 days' },
      { key: 'exp_total_30d', label: 'Other expenses', icon: Receipt, format: 'money', hint: () => 'Salaries, allowances, overheads (30d)' },
      { key: 'exp_fuel_liters_30d', label: 'Fuel volume', icon: Gauge, hint: () => 'Litres, last 30 days' },
    ],
    tabs: [
      {
        id: 'fuel', label: 'Fuel transactions', dataset: 'expenses.fuel', titleKey: 'bus_code', subtitleKey: 'trip_number',
        description: 'Every refuel with litres, price and odometer',
        columns: [
          { key: 'fuel_date', header: 'Date', type: 'datetime' }, { key: 'bus_code', header: 'Bus', type: 'code' },
          { key: 'trip_number', header: 'Trip', type: 'code' }, { key: 'liters', header: 'Litres', type: 'litres' },
          { key: 'price_per_liter', header: 'Price / L', type: 'money' }, { key: 'total_cost', header: 'Total', type: 'money' },
          { key: 'odometer', header: 'Odometer', type: 'km' },
        ],
      },
      {
        id: 'consumption', label: 'Fuel consumption', dataset: 'expenses.consumption', titleKey: 'bus_code',
        description: 'Efficiency per vehicle: litres per 100 km and cost per kilometre',
        columns: [
          { key: 'bus_code', header: 'Bus', type: 'code' }, { key: 'liters', header: 'Litres', type: 'litres' },
          { key: 'distance_km', header: 'Distance', type: 'km' }, { key: 'l_per_100km', header: 'L / 100 km', type: 'decimal' },
          { key: 'fuel_cost', header: 'Fuel cost', type: 'money' }, { key: 'cost_per_km', header: 'Cost / km', type: 'decimal' },
        ],
      },
      {
        id: 'driver', label: 'Driver expenses', dataset: 'expenses.driver', titleKey: 'driver', subtitleKey: 'description',
        description: 'Allowances and costs incurred by drivers on trips',
        columns: [
          { key: 'expense_date', header: 'Date', type: 'date' }, { key: 'driver', header: 'Driver', type: 'strong' },
          { key: 'category_name', header: 'Category' }, { key: 'trip_number', header: 'Trip', type: 'code' },
          { key: 'description', header: 'Description', type: 'muted' }, { key: 'amount', header: 'Amount', type: 'money' },
        ],
      },
      {
        id: 'tolls', label: 'Toll fees', dataset: 'expenses.tolls', titleKey: 'expense_reference', subtitleKey: 'route_name',
        description: 'Expressway and bridge tolls by trip',
        columns: [
          { key: 'expense_date', header: 'Date', type: 'date' }, { key: 'expense_reference', header: 'Reference', type: 'code' },
          { key: 'bus_code', header: 'Bus', type: 'code' }, { key: 'trip_number', header: 'Trip', type: 'code' },
          { key: 'route_name', header: 'Route' }, { key: 'amount', header: 'Amount', type: 'money' },
        ],
      },
      {
        id: 'operational', label: 'Operational costs', dataset: 'expenses.operational', titleKey: 'category', subtitleKey: 'month',
        description: 'All operating costs by month and category, including fuel and maintenance',
        columns: [
          { key: 'month', header: 'Month', type: 'date' }, { key: 'category', header: 'Category', type: 'strong' },
          { key: 'entries', header: 'Entries', type: 'number' }, { key: 'amount', header: 'Amount', type: 'money' },
        ],
      },
    ],
  },
  // 8 ---------------------------------------------------------------------------
  {
    id: 'tracking', number: 8, label: 'GPS & Real-Time Tracking', short: 'GPS & tracking', icon: Navigation, group: 'Operations',
    description: 'Live location, speed, trip progress, geofencing and arrival time estimates',
    kpis: [
      { key: 'gps_reporting', label: 'Buses reporting', icon: Navigation, hint: () => 'Position in the last 15 minutes' },
      { key: 'gps_moving', label: 'Moving now', icon: Gauge, hint: (k) => (v(k, 'gps_avg_speed') ? `Avg ${v(k, 'gps_avg_speed')} km/h` : 'No vehicles moving') },
      { key: 'trips_in_progress', label: 'Trips under way', icon: CalendarClock, hint: () => 'Tracked for ETA' },
      { key: 'gps_geofences', label: 'Geofences', icon: MapPin, hint: () => 'Active station zones' },
    ],
    tabs: [
      {
        id: 'live', label: 'Live positions', dataset: 'tracking.live', titleKey: 'bus_code', subtitleKey: 'trip_number',
        description: 'Latest reported position, speed and geofence for each vehicle',
        columns: [
          { key: 'bus_code', header: 'Bus', type: 'code' }, { key: 'trip_number', header: 'Trip', type: 'code' },
          { key: 'route_name', header: 'Route' }, { key: 'speed_kmh', header: 'Speed', type: 'speed' },
          { key: 'latitude', header: 'Lat', type: 'decimal' }, { key: 'longitude', header: 'Lon', type: 'decimal' },
          { key: 'inside_geofence', header: 'Geofence', type: 'muted' }, { key: 'recorded_at', header: 'Last ping', type: 'datetime' },
          { key: 'movement', header: 'State', type: 'status' },
        ],
      },
      {
        id: 'progress', label: 'Trip progress & ETA', dataset: 'tracking.progress', titleKey: 'trip_number', subtitleKey: 'route_name',
        description: 'Progress of trips under way and estimated arrival from current position and speed',
        columns: [
          { key: 'trip_number', header: 'Trip', type: 'code' }, { key: 'route_name', header: 'Route' },
          { key: 'bus_code', header: 'Bus', type: 'code' }, { key: 'progress_pct', header: 'Progress', type: 'progress' },
          { key: 'km_remaining', header: 'Remaining', type: 'km' }, { key: 'speed_kmh', header: 'Speed', type: 'speed' },
          { key: 'eta', header: 'ETA', type: 'datetime' }, { key: 'eta_vs_plan_min', header: 'vs. plan', type: 'deltaMinutes' },
        ],
      },
      {
        id: 'geofences', label: 'Geofencing', dataset: 'tracking.geofences', titleKey: 'geofence_name',
        description: 'Station zones and the vehicles currently inside them',
        columns: [
          { key: 'geofence_name', header: 'Zone', type: 'strong' }, { key: 'station_name', header: 'Station' },
          { key: 'radius_m', header: 'Radius (m)', type: 'number' }, { key: 'buses_inside', header: 'Buses inside', type: 'number' },
          { key: 'latitude', header: 'Lat', type: 'decimal' }, { key: 'longitude', header: 'Lon', type: 'decimal' },
          { key: 'status', header: 'Status', type: 'status' },
        ],
      },
      {
        id: 'history', label: 'GPS history', dataset: 'tracking.history', titleKey: 'bus_code', subtitleKey: 'recorded_at',
        description: 'Latest 500 position reports with speed check against the configured limit',
        columns: [
          { key: 'recorded_at', header: 'Time', type: 'datetime' }, { key: 'bus_code', header: 'Bus', type: 'code' },
          { key: 'trip_number', header: 'Trip', type: 'code' }, { key: 'latitude', header: 'Lat', type: 'decimal' },
          { key: 'longitude', header: 'Lon', type: 'decimal' }, { key: 'speed_kmh', header: 'Speed', type: 'speed' },
          { key: 'heading', header: 'Heading', type: 'number' }, { key: 'speed_check', header: 'Speed check', type: 'status' },
        ],
      },
    ],
  },
  // 9 ---------------------------------------------------------------------------
  {
    id: 'finance', number: 9, label: 'Finance & Revenue Management', short: 'Finance & revenue', icon: Wallet, group: 'Finance',
    description: 'Ticket revenue, payments, refunds, staff costs and profitability by route',
    kpis: [
      { key: 'fin_gross_30d', label: 'Gross revenue', icon: CircleDollarSign, format: 'money', hint: () => 'Payments, last 30 days' },
      { key: 'fin_refunds_30d', label: 'Refunds', icon: Receipt, format: 'money', hint: () => 'Last 30 days' },
      { key: 'fin_profit_30d', label: 'Operating result', icon: TrendingUp, format: 'money', hint: () => 'Net revenue minus costs (30d)' },
      { key: 'fin_payments_today', label: 'Payments today', icon: Wallet, hint: () => 'Since midnight' },
    ],
    tabs: [
      {
        id: 'revenue', label: 'Ticket revenue', dataset: 'finance.revenue', titleKey: 'route_name', subtitleKey: 'route_code',
        description: 'Gross and net ticket revenue by route, last 30 days',
        columns: [
          { key: 'route_code', header: 'Code', type: 'code' }, { key: 'route_name', header: 'Route', type: 'strong' },
          { key: 'payments', header: 'Payments', type: 'number' }, { key: 'gross_revenue', header: 'Gross', type: 'money' },
          { key: 'refunds', header: 'Refunds', type: 'money' }, { key: 'net_revenue', header: 'Net', type: 'money' },
          { key: 'avg_ticket', header: 'Avg ticket', type: 'money' },
        ],
      },
      {
        id: 'payments', label: 'Payments', dataset: 'finance.payments', titleKey: 'payment_reference', subtitleKey: 'passenger',
        description: 'Latest 1,000 payment transactions',
        columns: [
          { key: 'paid_at', header: 'Paid', type: 'datetime' }, { key: 'payment_reference', header: 'Reference', type: 'code' },
          { key: 'booking_number', header: 'Booking', type: 'code' }, { key: 'passenger', header: 'Passenger' },
          { key: 'payment_method', header: 'Method', type: 'status' }, { key: 'amount', header: 'Amount', type: 'money' },
          { key: 'payment_status', header: 'Status', type: 'status' },
        ],
      },
      {
        id: 'refunds', label: 'Refunds', dataset: 'finance.refunds', titleKey: 'refund_reference', subtitleKey: 'passenger',
        description: 'Refunds issued against payments',
        columns: [
          { key: 'refunded_at', header: 'Refunded', type: 'datetime' }, { key: 'refund_reference', header: 'Reference', type: 'code' },
          { key: 'payment_reference', header: 'Payment', type: 'code' }, { key: 'booking_number', header: 'Booking', type: 'code' },
          { key: 'passenger', header: 'Passenger' }, { key: 'amount', header: 'Amount', type: 'money' },
          { key: 'refund_status', header: 'Status', type: 'status' },
        ],
      },
      {
        id: 'staff', label: 'Driver & staff costs', dataset: 'finance.staff_costs', titleKey: 'staff', subtitleKey: 'month',
        description: 'Monthly salary and allowances per staff member',
        columns: [
          { key: 'month', header: 'Month', type: 'date' }, { key: 'staff', header: 'Staff', type: 'strong' },
          { key: 'employee_number', header: 'Employee no.', type: 'code' }, { key: 'salary', header: 'Salary', type: 'money' },
          { key: 'allowances', header: 'Allowances', type: 'money' }, { key: 'total_cost', header: 'Total', type: 'money' },
        ],
      },
      {
        id: 'profitability', label: 'Profitability by route', dataset: 'finance.profitability', titleKey: 'route_name', subtitleKey: 'route_code',
        description: 'Net revenue less fuel and trip expenses per route, completed trips in the last 30 days',
        columns: [
          { key: 'route_code', header: 'Code', type: 'code' }, { key: 'route_name', header: 'Route', type: 'strong' },
          { key: 'trips', header: 'Trips', type: 'number' }, { key: 'net_revenue', header: 'Net revenue', type: 'money' },
          { key: 'fuel_cost', header: 'Fuel', type: 'money' }, { key: 'trip_expenses', header: 'Trip costs', type: 'money' },
          { key: 'operating_profit', header: 'Profit', type: 'money' }, { key: 'margin_pct', header: 'Margin', type: 'percent' },
          { key: 'revenue_per_km', header: 'Revenue / km', type: 'decimal' },
        ],
      },
    ],
  },
  // 10 --------------------------------------------------------------------------
  {
    id: 'admin', number: 10, label: 'Administration & Security', short: 'Administration', icon: ShieldCheck, group: 'Administration',
    description: 'Users, role-based access control, audit logs, configuration and system monitoring',
    kpis: [
      { key: 'admin_users_active', label: 'Active users', icon: Users, hint: () => 'Can sign in' },
      { key: 'admin_roles', label: 'Roles', icon: ShieldCheck, hint: () => 'Access profiles' },
      { key: 'admin_audit_24h', label: 'Audit events', icon: ClipboardCheck, hint: () => 'Last 24 hours' },
      { key: 'admin_db_mb', label: 'Database size', icon: Gauge, hint: () => 'Megabytes' },
    ],
    tabs: [
      {
        id: 'users', label: 'Users', dataset: 'admin.users', titleKey: 'full_name', subtitleKey: 'username',
        description: 'User accounts, their roles and sign-in activity',
        columns: [
          { key: 'username', header: 'Username', type: 'code' }, { key: 'full_name', header: 'Name', type: 'strong' },
          { key: 'email', header: 'Email', type: 'muted' }, { key: 'roles', header: 'Roles' },
          { key: 'last_login_at', header: 'Last sign-in', type: 'datetime' }, { key: 'status', header: 'Status', type: 'status' },
        ],
      },
      {
        id: 'roles', label: 'Roles & permissions', dataset: 'admin.roles', titleKey: 'role_name', subtitleKey: 'role_code',
        description: 'Role-based access control: what each role may do and who holds it',
        columns: [
          { key: 'role_code', header: 'Role', type: 'code' }, { key: 'role_name', header: 'Name', type: 'strong' },
          { key: 'description', header: 'Description', type: 'muted' }, { key: 'users', header: 'Users', type: 'number' },
          { key: 'permissions', header: 'Permissions', type: 'muted' },
        ],
      },
      {
        id: 'audit', label: 'Audit logs', dataset: 'admin.audit', titleKey: 'action', subtitleKey: 'username',
        description: 'Who changed what, and when (latest 1,000 events)',
        columns: [
          { key: 'created_at', header: 'Time', type: 'datetime' }, { key: 'username', header: 'User', type: 'strong' },
          { key: 'action', header: 'Action', type: 'status' }, { key: 'entity_type', header: 'Entity' },
          { key: 'ip_address', header: 'IP', type: 'muted' }, { key: 'changes', header: 'Changes', type: 'muted' },
        ],
      },
      {
        id: 'settings', label: 'Configuration', dataset: 'admin.settings', titleKey: 'setting_key', subtitleKey: 'category',
        description: 'System settings that drive warnings, booking rules and tracking limits',
        columns: [
          { key: 'category', header: 'Area', type: 'strong' }, { key: 'setting_key', header: 'Setting', type: 'code' },
          { key: 'setting_value', header: 'Value', type: 'code' }, { key: 'description', header: 'Description', type: 'muted' },
          { key: 'updated_at', header: 'Updated', type: 'datetime' },
        ],
      },
      {
        id: 'monitoring', label: 'System monitoring', dataset: 'admin.monitoring', titleKey: 'metric', subtitleKey: 'component',
        description: 'Database, change-data-capture, integration and tracking health',
        columns: [
          { key: 'component', header: 'Component', type: 'strong' }, { key: 'metric', header: 'Metric' },
          { key: 'value', header: 'Value', type: 'code' }, { key: 'status', header: 'Status', type: 'status' },
        ],
      },
    ],
  },
];

export const MODULE_BY_ID = Object.fromEntries(MODULES.map((m) => [m.id, m])) as Record<ModuleId, ModuleSpec>;
export const isModuleId = (s: string): s is ModuleId => s in MODULE_BY_ID;
