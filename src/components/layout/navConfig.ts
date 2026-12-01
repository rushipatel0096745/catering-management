import {
  BarChart3,
  BookOpen,
  Boxes,
  CalendarDays,
  ClipboardCheck,
  ClipboardList,
  CookingPot,
  FileSearch,
  LayoutDashboard,
  Receipt,
  Settings,
  Store,
  Users,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import type { AppRole } from '@/types/database';

export type NavGroupKey = 'home' | 'orders' | 'money' | 'people' | 'kitchen' | 'settings';

export interface NavItem {
  to: string;
  labelKey: string;
  icon: LucideIcon;
  roles: AppRole[];
  group: NavGroupKey;
  mobilePrimary?: boolean;
}

export const NAV_GROUP_ORDER: { key: NavGroupKey; labelKey: string }[] = [
  { key: 'home', labelKey: 'nav.groups.home' },
  { key: 'orders', labelKey: 'nav.groups.orders' },
  { key: 'money', labelKey: 'nav.groups.money' },
  { key: 'people', labelKey: 'nav.groups.people' },
  { key: 'kitchen', labelKey: 'nav.groups.kitchen' },
  { key: 'settings', labelKey: 'nav.groups.settings' },
];

const ALL_ROLES: AppRole[] = ['owner', 'manager', 'accountant', 'supervisor'];
const OFFICE_ROLES: AppRole[] = ['owner', 'manager', 'accountant'];

export const NAV_ITEMS: NavItem[] = [
  {
    to: '/',
    labelKey: 'nav.dashboard',
    icon: LayoutDashboard,
    roles: ALL_ROLES,
    group: 'home',
    mobilePrimary: true,
  },
  {
    to: '/orders',
    labelKey: 'nav.orders',
    icon: ClipboardList,
    roles: OFFICE_ROLES,
    group: 'orders',
    mobilePrimary: true,
  },
  {
    to: '/calendar',
    labelKey: 'nav.calendar',
    icon: CalendarDays,
    roles: ['owner', 'manager', 'supervisor'],
    group: 'orders',
  },
  {
    to: '/expenses',
    labelKey: 'nav.expenses',
    icon: Receipt,
    roles: ALL_ROLES,
    group: 'money',
  },
  {
    to: '/cashbook',
    labelKey: 'nav.cashbook',
    icon: BookOpen,
    roles: OFFICE_ROLES,
    group: 'money',
    mobilePrimary: true,
  },
  {
    to: '/vendors',
    labelKey: 'nav.vendors',
    icon: Store,
    roles: ALL_ROLES,
    group: 'money',
  },
  {
    to: '/reports',
    labelKey: 'nav.reports',
    icon: BarChart3,
    roles: OFFICE_ROLES,
    group: 'money',
  },
  {
    to: '/staff',
    labelKey: 'nav.staff',
    icon: Users,
    roles: ALL_ROLES,
    group: 'people',
  },
  {
    to: '/attendance',
    labelKey: 'nav.attendance',
    icon: ClipboardCheck,
    roles: ALL_ROLES,
    group: 'people',
    mobilePrimary: true,
  },
  {
    to: '/inventory',
    labelKey: 'nav.inventory',
    icon: Boxes,
    roles: ALL_ROLES,
    group: 'kitchen',
    mobilePrimary: true,
  },
  {
    to: '/equipment',
    labelKey: 'nav.equipment',
    icon: Wrench,
    roles: ALL_ROLES,
    group: 'kitchen',
  },
  {
    to: '/dishes',
    labelKey: 'nav.dishes',
    icon: CookingPot,
    roles: OFFICE_ROLES,
    group: 'kitchen',
  },
  {
    to: '/audit',
    labelKey: 'nav.audit',
    icon: FileSearch,
    roles: ['owner', 'manager'],
    group: 'settings',
  },
  {
    to: '/settings',
    labelKey: 'nav.settings',
    icon: Settings,
    roles: ['owner', 'manager'],
    group: 'settings',
  },
];

export function getNavItemsForRole(role: AppRole | undefined): NavItem[] {
  if (!role) return [];
  return NAV_ITEMS.filter((item) => item.roles.includes(role));
}

export function getGroupedNavItems(role: AppRole | undefined) {
  const items = getNavItemsForRole(role);
  return NAV_GROUP_ORDER.map((group) => ({
    ...group,
    items: items.filter((i) => i.group === group.key),
  })).filter((g) => g.items.length > 0);
}
