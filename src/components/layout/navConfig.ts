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

export interface NavItem {
  to: string;
  labelKey: string;
  icon: LucideIcon;
  roles: AppRole[];
  mobilePrimary?: boolean;
}

const ALL_ROLES: AppRole[] = ['owner', 'manager', 'accountant', 'supervisor'];
const OFFICE_ROLES: AppRole[] = ['owner', 'manager', 'accountant'];

export const NAV_ITEMS: NavItem[] = [
  {
    to: '/',
    labelKey: 'nav.dashboard',
    icon: LayoutDashboard,
    roles: ALL_ROLES,
    mobilePrimary: true,
  },
  {
    to: '/orders',
    labelKey: 'nav.orders',
    icon: ClipboardList,
    roles: OFFICE_ROLES,
    mobilePrimary: true,
  },
  {
    to: '/calendar',
    labelKey: 'nav.calendar',
    icon: CalendarDays,
    roles: ['owner', 'manager', 'supervisor'],
    mobilePrimary: true,
  },
  {
    to: '/dishes',
    labelKey: 'nav.dishes',
    icon: CookingPot,
    roles: OFFICE_ROLES,
  },
  {
    to: '/expenses',
    labelKey: 'nav.expenses',
    icon: Receipt,
    roles: ALL_ROLES,
    mobilePrimary: true,
  },
  {
    to: '/staff',
    labelKey: 'nav.staff',
    icon: Users,
    roles: ALL_ROLES,
  },
  {
    to: '/attendance',
    labelKey: 'nav.attendance',
    icon: ClipboardCheck,
    roles: ALL_ROLES,
    mobilePrimary: true,
  },
  {
    to: '/inventory',
    labelKey: 'nav.inventory',
    icon: Boxes,
    roles: ALL_ROLES,
    mobilePrimary: true,
  },
  {
    to: '/equipment',
    labelKey: 'nav.equipment',
    icon: Wrench,
    roles: ALL_ROLES,
  },
  {
    to: '/vendors',
    labelKey: 'nav.vendors',
    icon: Store,
    roles: ALL_ROLES,
  },
  {
    to: '/cashbook',
    labelKey: 'nav.cashbook',
    icon: BookOpen,
    roles: OFFICE_ROLES,
  },
  {
    to: '/reports',
    labelKey: 'nav.reports',
    icon: BarChart3,
    roles: OFFICE_ROLES,
  },
  {
    to: '/audit',
    labelKey: 'nav.audit',
    icon: FileSearch,
    roles: ['owner', 'manager'],
  },
  {
    to: '/settings',
    labelKey: 'nav.settings',
    icon: Settings,
    roles: ['owner', 'manager'],
  },
];

export function getNavItemsForRole(role: AppRole | undefined): NavItem[] {
  if (!role) return [];
  return NAV_ITEMS.filter((item) => item.roles.includes(role));
}
