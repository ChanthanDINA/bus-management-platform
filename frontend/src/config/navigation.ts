import { LayoutDashboard, type LucideIcon } from 'lucide-react';
import type { ViewId } from '../lib/types';
import { MODULES, MODULE_BY_ID, isModuleId } from './modules';

export interface NavItem { id: ViewId; label: string; icon: LucideIcon; number?: number; badgeKpi?: string }
export interface NavGroup { label: string; items: NavItem[] }

const GROUP_ORDER = ['Operations', 'Network', 'Fleet & staff', 'Finance', 'Administration'];

export const NAV: NavGroup[] = [
  { label: 'Dashboard', items: [{ id: 'overview', label: 'Overview', icon: LayoutDashboard }] },
  ...GROUP_ORDER.map((group) => ({
    label: group,
    items: MODULES.filter((m) => m.group === group).map((m) => ({
      id: m.id, label: m.short, icon: m.icon, number: m.number, badgeKpi: m.badgeKpi,
    })),
  })),
];

export const isView = (value: string): value is ViewId => value === 'overview' || isModuleId(value);
export const viewLabel = (id: ViewId) => (id === 'overview' ? 'Overview' : MODULE_BY_ID[id].label);
export const viewGroup = (id: ViewId) => (id === 'overview' ? 'Dashboard' : MODULE_BY_ID[id].group);
