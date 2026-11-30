import { createBrowserRouter, Navigate } from 'react-router-dom';
import { PlaceholderPage } from '@/components/common/PlaceholderPage';
import { AppShell } from '@/components/layout/AppShell';
import { LoginPage } from '@/features/auth/LoginPage';
import { RequireAuth } from '@/features/auth/RequireAuth';
import { RequireRole } from '@/features/auth/RequireRole';
import { DishesPage } from '@/features/dishes/DishesPage';
import { OrderDetailPage } from '@/features/orders/OrderDetailPage';
import { OrderFormPage } from '@/features/orders/OrderFormPage';
import { OrdersListPage } from '@/features/orders/OrdersListPage';
import { SettingsPage } from '@/features/settings/SettingsPage';
import { StaffPage } from '@/features/staff/StaffPage';
import { VendorsPage } from '@/features/vendors/VendorsPage';
import type { AppRole } from '@/types/database';

const ALL_ROLES: AppRole[] = ['owner', 'manager', 'accountant', 'supervisor'];
const OFFICE_ROLES: AppRole[] = ['owner', 'manager', 'accountant'];

function roleGuard(roles: AppRole[], titleKey: string) {
  return (
    <RequireRole roles={roles}>
      <PlaceholderPage titleKey={titleKey} />
    </RequireRole>
  );
}

export const router = createBrowserRouter([
  {
    path: '/login',
    element: <LoginPage />,
  },
  {
    element: <RequireAuth />,
    children: [
      {
        element: <AppShell />,
        children: [
          {
            path: '/',
            element: roleGuard(OFFICE_ROLES, 'nav.dashboard'),
          },
          {
            path: '/orders',
            element: (
              <RequireRole roles={OFFICE_ROLES}>
                <OrdersListPage />
              </RequireRole>
            ),
          },
          {
            path: '/orders/new',
            element: (
              <RequireRole roles={['owner', 'manager']}>
                <OrderFormPage />
              </RequireRole>
            ),
          },
          {
            path: '/orders/:id/edit',
            element: (
              <RequireRole roles={['owner', 'manager']}>
                <OrderFormPage />
              </RequireRole>
            ),
          },
          {
            path: '/orders/:id',
            element: (
              <RequireRole roles={ALL_ROLES}>
                <OrderDetailPage />
              </RequireRole>
            ),
          },
          {
            path: '/calendar',
            element: roleGuard(['owner', 'manager', 'supervisor'], 'nav.calendar'),
          },
          {
            path: '/dishes',
            element: (
              <RequireRole roles={OFFICE_ROLES}>
                <DishesPage />
              </RequireRole>
            ),
          },
          {
            path: '/dishes/:id',
            element: roleGuard(['owner', 'manager'], 'nav.dishDetail'),
          },
          {
            path: '/expenses',
            element: roleGuard(ALL_ROLES, 'nav.expenses'),
          },
          {
            path: '/expenses/new',
            element: roleGuard(ALL_ROLES, 'nav.newExpense'),
          },
          {
            path: '/staff',
            element: (
              <RequireRole roles={ALL_ROLES}>
                <StaffPage />
              </RequireRole>
            ),
          },
          {
            path: '/staff/:id',
            element: roleGuard(OFFICE_ROLES, 'nav.staffDetail'),
          },
          {
            path: '/attendance',
            element: roleGuard(ALL_ROLES, 'nav.attendance'),
          },
          {
            path: '/inventory',
            element: roleGuard(ALL_ROLES, 'nav.inventory'),
          },
          {
            path: '/inventory/movements',
            element: roleGuard(ALL_ROLES, 'nav.stockMovements'),
          },
          {
            path: '/equipment',
            element: roleGuard(ALL_ROLES, 'nav.equipment'),
          },
          {
            path: '/vendors',
            element: (
              <RequireRole roles={ALL_ROLES}>
                <VendorsPage />
              </RequireRole>
            ),
          },
          {
            path: '/vendors/:id',
            element: roleGuard(OFFICE_ROLES, 'nav.vendorDetail'),
          },
          {
            path: '/reports',
            element: roleGuard(OFFICE_ROLES, 'nav.reports'),
          },
          {
            path: '/settings',
            element: (
              <RequireRole roles={['owner', 'manager']}>
                <SettingsPage />
              </RequireRole>
            ),
          },
          {
            path: '/audit',
            element: roleGuard(['owner', 'manager'], 'nav.audit'),
          },
          {
            path: '*',
            element: <Navigate to="/" replace />,
          },
        ],
      },
    ],
  },
]);
