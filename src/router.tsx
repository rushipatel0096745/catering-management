import { lazy, Suspense } from 'react';
import { createBrowserRouter, Navigate } from 'react-router-dom';
import { PlaceholderPage } from '@/components/common/PlaceholderPage';
import { AppShell } from '@/components/layout/AppShell';
import { LoginPage } from '@/features/auth/LoginPage';
import { RequireAuth } from '@/features/auth/RequireAuth';
import { RequireRole } from '@/features/auth/RequireRole';
import { CalendarPage } from '@/features/calendar/CalendarPage';
import { DashboardPage } from '@/features/dashboard/DashboardPage';
import { DishDetailPage } from '@/features/dishes/DishDetailPage';
import { DishesPage } from '@/features/dishes/DishesPage';
import { EquipmentDetailPage } from '@/features/equipment/EquipmentDetailPage';
import { EquipmentPage } from '@/features/equipment/EquipmentPage';
import { InventoryPage } from '@/features/inventory/InventoryPage';
import { ItemDetailPage } from '@/features/inventory/ItemDetailPage';
import { ItemsPage } from '@/features/inventory/ItemsPage';
import { MovementsPage } from '@/features/inventory/MovementsPage';
import { PurchasePage } from '@/features/inventory/PurchasePage';
import { CashbookPage } from '@/features/cashbook/CashbookPage';
import { ExpenseFormPage } from '@/features/expenses/ExpenseFormPage';
import { ExpensesListPage } from '@/features/expenses/ExpensesListPage';
import { OrderDetailPage } from '@/features/orders/OrderDetailPage';
import { OrderFormPage } from '@/features/orders/OrderFormPage';
import { OrdersListPage } from '@/features/orders/OrdersListPage';
import { SettingsPage } from '@/features/settings/SettingsPage';
import { AttendancePage } from '@/features/staff/AttendancePage';
import { StaffDetailPage } from '@/features/staff/StaffDetailPage';
import { StaffPage } from '@/features/staff/StaffPage';
import { VendorDetailPage } from '@/features/vendors/VendorDetailPage';
import { VendorsPage } from '@/features/vendors/VendorsPage';
import type { AppRole } from '@/types/database';

const ReportsPage = lazy(() =>
  import('@/features/reports/ReportsPage').then((m) => ({ default: m.ReportsPage })),
);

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
            element: (
              <RequireRole roles={ALL_ROLES}>
                <DashboardPage />
              </RequireRole>
            ),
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
            element: (
              <RequireRole roles={['owner', 'manager', 'supervisor']}>
                <CalendarPage />
              </RequireRole>
            ),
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
            element: (
              <RequireRole roles={OFFICE_ROLES}>
                <DishDetailPage />
              </RequireRole>
            ),
          },
          {
            path: '/expenses',
            element: (
              <RequireRole roles={ALL_ROLES}>
                <ExpensesListPage />
              </RequireRole>
            ),
          },
          {
            path: '/expenses/new',
            element: (
              <RequireRole roles={ALL_ROLES}>
                <ExpenseFormPage />
              </RequireRole>
            ),
          },
          {
            path: '/expenses/:id/edit',
            element: (
              <RequireRole roles={OFFICE_ROLES}>
                <ExpenseFormPage />
              </RequireRole>
            ),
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
            element: (
              <RequireRole roles={OFFICE_ROLES}>
                <StaffDetailPage />
              </RequireRole>
            ),
          },
          {
            path: '/attendance',
            element: (
              <RequireRole roles={ALL_ROLES}>
                <AttendancePage />
              </RequireRole>
            ),
          },
          {
            path: '/inventory',
            element: (
              <RequireRole roles={ALL_ROLES}>
                <InventoryPage />
              </RequireRole>
            ),
          },
          {
            path: '/inventory/items',
            element: (
              <RequireRole roles={ALL_ROLES}>
                <ItemsPage />
              </RequireRole>
            ),
          },
          {
            path: '/inventory/items/:id',
            element: (
              <RequireRole roles={ALL_ROLES}>
                <ItemDetailPage />
              </RequireRole>
            ),
          },
          {
            path: '/inventory/purchase',
            element: (
              <RequireRole roles={ALL_ROLES}>
                <PurchasePage />
              </RequireRole>
            ),
          },
          {
            path: '/inventory/movements',
            element: (
              <RequireRole roles={ALL_ROLES}>
                <MovementsPage />
              </RequireRole>
            ),
          },
          {
            path: '/equipment',
            element: (
              <RequireRole roles={ALL_ROLES}>
                <EquipmentPage />
              </RequireRole>
            ),
          },
          {
            path: '/equipment/:id',
            element: (
              <RequireRole roles={ALL_ROLES}>
                <EquipmentDetailPage />
              </RequireRole>
            ),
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
            element: (
              <RequireRole roles={OFFICE_ROLES}>
                <VendorDetailPage />
              </RequireRole>
            ),
          },
          {
            path: '/cashbook',
            element: (
              <RequireRole roles={OFFICE_ROLES}>
                <CashbookPage />
              </RequireRole>
            ),
          },
          {
            path: '/reports',
            element: (
              <RequireRole roles={OFFICE_ROLES}>
                <Suspense fallback={<div className="h-40 animate-pulse rounded-lg border bg-muted/40" />}>
                  <ReportsPage />
                </Suspense>
              </RequireRole>
            ),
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
