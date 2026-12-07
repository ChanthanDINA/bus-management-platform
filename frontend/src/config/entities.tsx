import { ArrowRight, CalendarDays, MapPin, Route as RouteIcon, Truck, Users, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import type { Column } from '../components/DataTable';
import { StatusBadge } from '../components/StatusBadge';
import { fmt } from '../lib/format';
import { ICON } from '../lib/ui';
import type { Bus, Driver, EntityKey, Lookups, OpsData, RouteRecord, Station, Trip } from '../lib/types';

export interface DetailField { label: string; value: ReactNode; mono?: boolean }

export interface EntityConfig<T> {
  key: EntityKey;
  title: string;
  singular: string;
  description: string;
  icon: LucideIcon;
  searchPlaceholder: string;
  columns: (l: Lookups) => Column<T>[];
  recordTitle: (row: T) => string;
  recordSubtitle: (row: T, l: Lookups) => ReactNode;
  fields: (row: T, l: Lookups) => DetailField[];
}

/* ---------- id → readable label helpers ---------- */
const stationName = (l: Lookups, id: string) => l.stations.get(id)?.station_name ?? fmt.empty;
const stationCode = (l: Lookups, id: string) => l.stations.get(id)?.station_code ?? '?';
const busCode = (l: Lookups, id: string) => l.buses.get(id)?.bus_code ?? fmt.empty;

function Corridor({ from, to }: { from: string; to: string }) {
  return (
    <span className="corridor">
      {from}<ArrowRight size={ICON.xs} />{to}
    </span>
  );
}

function routeCorridor(l: Lookups, route: RouteRecord | undefined) {
  if (!route) return fmt.empty;
  return <Corridor from={stationCode(l, route.origin_station_id)} to={stationCode(l, route.destination_station_id)} />;
}

const minutesBetween = (a: string, b: string) => Math.round((new Date(b).getTime() - new Date(a).getTime()) / 60000);
const time = (v: string | null) => (v ? new Date(v).getTime() : 0);

/* ---------- configs ---------- */
const trips: EntityConfig<Trip> = {
  key: 'trips',
  title: 'Trips',
  singular: 'Trip',
  description: 'Scheduled and in-progress intercity departures',
  icon: CalendarDays,
  searchPlaceholder: 'Search by trip, route, bus or status…',
  columns: (l) => [
    { key: 'trip', header: 'Trip', mono: true, value: (r) => r.trip_number, render: (r) => <b>{r.trip_number}</b> },
    {
      key: 'route', header: 'Route',
      value: (r) => l.routes.get(r.route_id)?.route_name ?? '',
      render: (r) => {
        const route = l.routes.get(r.route_id);
        return <div className="cell-stack"><span>{route?.route_name ?? fmt.empty}</span><small>{routeCorridor(l, route)}</small></div>;
      },
    },
    { key: 'bus', header: 'Bus', mono: true, value: (r) => busCode(l, r.bus_id), render: (r) => busCode(l, r.bus_id) },
    { key: 'departure', header: 'Departure', value: (r) => time(r.departure_at), render: (r) => fmt.dateTime(r.departure_at) },
    { key: 'arrival', header: 'Est. arrival', value: (r) => time(r.expected_arrival_at), render: (r) => fmt.dateTime(r.expected_arrival_at) },
    {
      key: 'duration', header: 'Duration', align: 'right',
      value: (r) => minutesBetween(r.departure_at, r.expected_arrival_at),
      render: (r) => fmt.duration(minutesBetween(r.departure_at, r.expected_arrival_at)),
    },
    { key: 'status', header: 'Status', value: (r) => r.trip_status, render: (r) => <StatusBadge status={r.trip_status} /> },
  ],
  recordTitle: (r) => r.trip_number,
  recordSubtitle: (r, l) => l.routes.get(r.route_id)?.route_name ?? 'Trip details',
  fields: (r, l) => {
    const route = l.routes.get(r.route_id);
    return [
      { label: 'Status', value: <StatusBadge status={r.trip_status} /> },
      { label: 'Route', value: route ? `${route.route_code} · ${route.route_name}` : fmt.empty },
      { label: 'Corridor', value: route ? <Corridor from={stationName(l, route.origin_station_id)} to={stationName(l, route.destination_station_id)} /> : fmt.empty },
      { label: 'Bus', value: busCode(l, r.bus_id), mono: true },
      { label: 'Scheduled departure', value: fmt.dateTime(r.departure_at) },
      { label: 'Expected arrival', value: fmt.dateTime(r.expected_arrival_at) },
      { label: 'Actual departure', value: fmt.dateTime(r.actual_departure_at) },
      { label: 'Actual arrival', value: fmt.dateTime(r.actual_arrival_at) },
    ];
  },
};

const buses: EntityConfig<Bus> = {
  key: 'buses',
  title: 'Fleet',
  singular: 'Bus',
  description: 'Vehicles, capacity and operational availability',
  icon: Truck,
  searchPlaceholder: 'Search by code, plate, make or status…',
  columns: () => [
    { key: 'code', header: 'Bus code', mono: true, value: (r) => r.bus_code, render: (r) => <b>{r.bus_code}</b> },
    { key: 'reg', header: 'Registration', mono: true, value: (r) => r.registration_number, render: (r) => r.registration_number },
    {
      key: 'model', header: 'Make & model',
      value: (r) => [r.manufacturer, r.model].filter(Boolean).join(' '),
      render: (r) => [r.manufacturer, r.model].filter(Boolean).join(' ') || fmt.empty,
    },
    { key: 'year', header: 'Year', align: 'right', value: (r) => r.manufacturing_year ?? 0, render: (r) => r.manufacturing_year ?? fmt.empty },
    { key: 'seats', header: 'Seats', align: 'right', value: (r) => r.seating_capacity, render: (r) => r.seating_capacity },
    { key: 'odo', header: 'Odometer', align: 'right', value: (r) => Number(r.current_odometer), render: (r) => `${fmt.number(r.current_odometer)} km` },
    { key: 'status', header: 'Status', value: (r) => r.status, render: (r) => <StatusBadge status={r.status} /> },
  ],
  recordTitle: (r) => r.bus_code,
  recordSubtitle: (r) => r.registration_number,
  fields: (r) => [
    { label: 'Status', value: <StatusBadge status={r.status} /> },
    { label: 'Registration', value: r.registration_number, mono: true },
    { label: 'Manufacturer', value: r.manufacturer ?? fmt.empty },
    { label: 'Model', value: r.model ?? fmt.empty },
    { label: 'Year', value: r.manufacturing_year ?? fmt.empty },
    { label: 'Seating capacity', value: `${r.seating_capacity} seats` },
    { label: 'Fuel type', value: fmt.label(r.fuel_type) },
    { label: 'Odometer', value: `${fmt.number(r.current_odometer)} km` },
  ],
};

const drivers: EntityConfig<Driver> = {
  key: 'drivers',
  title: 'Drivers',
  singular: 'Driver',
  description: 'Licensed crew and employment status',
  icon: Users,
  searchPlaceholder: 'Search by employee or licence number…',
  columns: () => [
    { key: 'emp', header: 'Employee no.', mono: true, value: (r) => r.employee_number, render: (r) => <b>{r.employee_number}</b> },
    { key: 'lic', header: 'Licence', mono: true, value: (r) => r.license_number, render: (r) => r.license_number },
    {
      key: 'expiry', header: 'Licence expiry', value: (r) => time(r.license_expiry),
      render: (r) => {
        const soon = r.license_expiry && time(r.license_expiry) - Date.now() < 60 * 864e5;
        return <span className={soon ? 'text-warning' : undefined}>{fmt.date(r.license_expiry)}</span>;
      },
    },
    { key: 'hired', header: 'Hire date', value: (r) => time(r.hire_date), render: (r) => fmt.date(r.hire_date) },
    { key: 'status', header: 'Status', value: (r) => r.employment_status, render: (r) => <StatusBadge status={r.employment_status} /> },
  ],
  recordTitle: (r) => r.employee_number,
  recordSubtitle: () => 'Driver record',
  fields: (r) => [
    { label: 'Status', value: <StatusBadge status={r.employment_status} /> },
    { label: 'Licence number', value: r.license_number, mono: true },
    { label: 'Licence expiry', value: fmt.date(r.license_expiry) },
    { label: 'Hire date', value: fmt.date(r.hire_date) },
  ],
};

const stations: EntityConfig<Station> = {
  key: 'stations',
  title: 'Stations',
  singular: 'Station',
  description: 'Active terminals and stops across the network',
  icon: MapPin,
  searchPlaceholder: 'Search by code, name or province…',
  columns: () => [
    { key: 'code', header: 'Code', mono: true, value: (r) => r.station_code, render: (r) => <b>{r.station_code}</b> },
    { key: 'name', header: 'Station', value: (r) => r.station_name, render: (r) => r.station_name },
    { key: 'province', header: 'Province', value: (r) => r.province, render: (r) => r.province },
    { key: 'address', header: 'Address', value: (r) => r.address ?? '', render: (r) => <span className="muted">{r.address ?? fmt.empty}</span> },
    { key: 'status', header: 'Status', value: (r) => (r.is_active ? 'ACTIVE' : 'INACTIVE'), render: (r) => <StatusBadge status={r.is_active ? 'ACTIVE' : 'INACTIVE'} /> },
  ],
  recordTitle: (r) => r.station_name,
  recordSubtitle: (r) => `${r.station_code} · ${r.province}`,
  fields: (r) => [
    { label: 'Status', value: <StatusBadge status={r.is_active ? 'ACTIVE' : 'INACTIVE'} /> },
    { label: 'Code', value: r.station_code, mono: true },
    { label: 'Province', value: r.province },
    { label: 'Address', value: r.address ?? fmt.empty },
    {
      label: 'Coordinates', mono: true,
      value: r.latitude != null && r.longitude != null ? `${Number(r.latitude).toFixed(4)}, ${Number(r.longitude).toFixed(4)}` : fmt.empty,
    },
  ],
};

const routes: EntityConfig<RouteRecord> = {
  key: 'routes',
  title: 'Routes',
  singular: 'Route',
  description: 'Origin–destination corridors, distance and fares',
  icon: RouteIcon,
  searchPlaceholder: 'Search by code, name or station…',
  columns: (l) => [
    { key: 'code', header: 'Code', mono: true, value: (r) => r.route_code, render: (r) => <b>{r.route_code}</b> },
    { key: 'name', header: 'Route', value: (r) => r.route_name, render: (r) => r.route_name },
    {
      key: 'corridor', header: 'Corridor',
      value: (r) => `${stationName(l, r.origin_station_id)} ${stationName(l, r.destination_station_id)}`,
      render: (r) => <Corridor from={stationName(l, r.origin_station_id)} to={stationName(l, r.destination_station_id)} />,
    },
    { key: 'distance', header: 'Distance', align: 'right', value: (r) => Number(r.distance_km ?? 0), render: (r) => (r.distance_km ? `${fmt.number(r.distance_km)} km` : fmt.empty) },
    { key: 'duration', header: 'Est. duration', align: 'right', value: (r) => r.estimated_duration_minutes ?? 0, render: (r) => fmt.duration(r.estimated_duration_minutes) },
    { key: 'fare', header: 'Base fare', align: 'right', value: (r) => Number(r.base_fare), render: (r) => fmt.money(r.base_fare, r.currency) },
    { key: 'status', header: 'Status', value: (r) => r.status, render: (r) => <StatusBadge status={r.status} /> },
  ],
  recordTitle: (r) => r.route_name,
  recordSubtitle: (r) => r.route_code,
  fields: (r, l) => [
    { label: 'Status', value: <StatusBadge status={r.status} /> },
    { label: 'Origin', value: stationName(l, r.origin_station_id) },
    { label: 'Destination', value: stationName(l, r.destination_station_id) },
    { label: 'Distance', value: r.distance_km ? `${fmt.number(r.distance_km, 1)} km` : fmt.empty },
    { label: 'Estimated duration', value: fmt.duration(r.estimated_duration_minutes) },
    { label: 'Base fare', value: fmt.money(r.base_fare, r.currency) },
  ],
};

export const ENTITIES: { [K in EntityKey]: EntityConfig<OpsData[K][number]> } = { trips, buses, drivers, stations, routes };
