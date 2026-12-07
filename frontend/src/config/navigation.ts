import { CalendarDays, LayoutDashboard, MapPin, Route, Ticket, Truck, Users, type LucideIcon } from 'lucide-react';
import type { EntityKey, ViewId } from '../lib/types';

export interface NavItem { id: ViewId; label: string; icon: LucideIcon; countKey?: EntityKey }
export interface NavGroup { label: string; items: NavItem[] }

export const NAV: NavGroup[] = [
  {
    label: 'Operations',
    items: [
      { id: 'overview', label: 'Overview', icon: LayoutDashboard },
      { id: 'trips', label: 'Trips', icon: CalendarDays, countKey: 'trips' },
      { id: 'bookings', label: 'Bookings', icon: Ticket },
    ],
  },
  {
    label: 'Assets',
    items: [
      { id: 'buses', label: 'Fleet', icon: Truck, countKey: 'buses' },
      { id: 'drivers', label: 'Drivers', icon: Users, countKey: 'drivers' },
    ],
  },
  {
    label: 'Network',
    items: [
      { id: 'routes', label: 'Routes', icon: Route, countKey: 'routes' },
      { id: 'stations', label: 'Stations', icon: MapPin, countKey: 'stations' },
    ],
  },
];

export const ALL_VIEWS = NAV.flatMap((g) => g.items);
export const findView = (id: ViewId) => ALL_VIEWS.find((v) => v.id === id) ?? ALL_VIEWS[0]!;
export const groupOf = (id: ViewId) => NAV.find((g) => g.items.some((i) => i.id === id))?.label ?? '';
export const isView = (value: string): value is ViewId => ALL_VIEWS.some((v) => v.id === value);
