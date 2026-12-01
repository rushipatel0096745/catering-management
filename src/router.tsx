import { lazy, Suspense, type ReactNode } from 'react';
import { createBrowserRouter, Navigate } from 'react-router-dom';
import { PlaceholderPage } from '@/components/common/PlaceholderPage';
import { AppShell } from '@/components/layout/AppShell';
import { LoginPage } from '@/features/auth/LoginPage';
import { RequireAuth } from '@/features/auth/RequireAuth';
import { RequireRole } from '@/features/auth/RequireRole';
import type { AppRole } from '@/types/database';

const DashboardPage = lazy(() => import('@/features/dashboard/DashboardPage').then((m) => ({ default: m.DashboardPage })));
const OrdersListPage = lazy(() => import('@/features/orders/OrdersListPage').then((m) => ({ default: m.OrdersListPage })));
const OrderFormPage = lazy(() => import('@/features/orders/OrderFormPage').then((m) => ({ default: m.OrderFormPage })));
const OrderDetailPage = lazy(() => import('@/features/orders/OrderDetailPage').then((m) => ({ default: m.OrderDetailPage })));
const CalendarPage = lazy(() => import('@/features/calendar/CalendarPage').then((m) => ({ default: m.CalendarPage })));
const DishesPage = lazy(() => import('@/features/dishes/DishesPage').then((m) => ({ default: m.DishesPage })));
const DishDetailPage = lazy(() => import('@/features/dishes/DishDetailPage').then((m) => ({ default: m.DishDetailPage })));
const ExpensesListPage = lazy(() => import('@/features/expenses/ExpensesListPage').then((m) => ({ default: m.ExpensesListPage })));
const ExpenseFormPage = lazy(() => import('@/features/expenses/ExpenseFormPage').then((m) => ({ default: m.ExpenseFormPage })));
const StaffPage = lazy(() => import('@/features/staff/StaffPage').then((m) => ({ default: m.StaffPage })));
const StaffDetailPage = lazy(() => import('@/features/staff/StaffDetailPage').then((m) => ({ default: m.StaffDetailPage })));
const AttendancePage = lazy(() => import('@/features/staff/AttendancePage').then((m) => ({ default: m.AttendancePage })));
const InventoryPage = lazy(() => import('@/features/inventory/InventoryPage').then((m) => ({ default: m.InventoryPage })));
const ItemsPage = lazy(() => import('@/features/inventory/ItemsPage').then((m) => ({ default: m.ItemsPage })));
const ItemDetailPage = lazy(() => import('@/features/inventory/ItemDetailPage').then((m) => ({ default: m.ItemDetailPage })));
const PurchasePage = lazy(() => import('@/features/inventory/PurchasePage').then((m) => ({ default: m.PurchasePage })));
const MovementsPage = lazy(() => import('@/features/inventory/MovementsPage').then((m) => ({ default: m.MovementsPage })));
const EquipmentPage = lazy(() => import('@/features/equipment/EquipmentPage').then((m) => ({ default: m.EquipmentPage })));
const EquipmentDetailPage = lazy(() => import('@/features/equipment/EquipmentDetailPage').then((m) => ({ default: m.EquipmentDetailPage })));
const VendorsPage = lazy(() => import('@/features/vendors/VendorsPage').then((m) => ({ default: m.VendorsPage })));
const VendorDetailPage = lazy(() => import('@/features/vendors/VendorDetailPage').then((m) => ({ default: m.VendorDetailPage })));
const CashbookPage = lazy(() => import('@/features/cashbook/CashbookPage').then((m) => ({ default: m.CashbookPage })));
const ReportsPage = lazy(() => import('@/features/reports/ReportsPage').then((m) => ({ default: m.ReportsPage })));
const SettingsPage = lazy(() => import('@/features/settings/SettingsPage').then((m) => ({ default: m.SettingsPage })));

const ALL_ROLES: AppRole[] = ['owner', 'manager', 'accountant', 'supervisor'];
const OFFICE_ROLES: AppRole[] = ['owner', 'manager', 'accountant'];

const RouteFallback = <div className="h-40 animate-pulse rounded-lg border bg-muted/40" />;

function guard(roles: AppRole[], node: ReactNode) {
  return (
    <RequireRole roles={roles}>
      <Suspense fallback={RouteFallback}>{node}</Suspense>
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
          { path: '/', element: guard(ALL_ROLES, <DashboardPage />) },
          { path: '/orders', element: guard(OFFICE_ROLES, <OrdersListPage />) },
          { path: '/orders/new', element: guard(['owner', 'manager'], <OrderFormPage />) },
          { path: '/orders/:id/edit', element: guard(['owner', 'manager'], <OrderFormPage />) },
          { path: '/orders/:id', element: guard(ALL_ROLES, <OrderDetailPage />) },
          { path: '/calendar', element: guard(['owner', 'manager', 'supervisor'], <CalendarPage />) },
          { path: '/dishes', element: guard(OFFICE_ROLES, <DishesPage />) },
          { path: '/dishes/:id', element: guard(OFFICE_ROLES, <DishDetailPage />) },
          { path: '/expenses', element: guard(ALL_ROLES, <ExpensesListPage />) },
          { path: '/expenses/new', element: guard(ALL_ROLES, <ExpenseFormPage />) },
          { path: '/expenses/:id/edit', element: guard(OFFICE_ROLES, <ExpenseFormPage />) },
          { path: '/staff', element: guard(ALL_ROLES, <StaffPage />) },
          { path: '/staff/:id', element: guard(OFFICE_ROLES, <StaffDetailPage />) },
          { path: '/attendance', element: guard(ALL_ROLES, <AttendancePage />) },
          { path: '/inventory', element: guard(ALL_ROLES, <InventoryPage />) },
          { path: '/inventory/items', element: guard(ALL_ROLES, <ItemsPage />) },
          { path: '/inventory/items/:id', element: guard(ALL_ROLES, <ItemDetailPage />) },
          { path: '/inventory/purchase', element: guard(ALL_ROLES, <PurchasePage />) },
          { path: '/inventory/movements', element: guard(ALL_ROLES, <MovementsPage />) },
          { path: '/equipment', element: guard(ALL_ROLES, <EquipmentPage />) },
          { path: '/equipment/:id', element: guard(ALL_ROLES, <EquipmentDetailPage />) },
          { path: '/vendors', element: guard(ALL_ROLES, <VendorsPage />) },
          { path: '/vendors/:id', element: guard(OFFICE_ROLES, <VendorDetailPage />) },
          { path: '/cashbook', element: guard(OFFICE_ROLES, <CashbookPage />) },
          { path: '/reports', element: guard(OFFICE_ROLES, <ReportsPage />) },
          { path: '/settings', element: guard(['owner', 'manager'], <SettingsPage />) },
          {
            path: '/audit',
            element: (
              <RequireRole roles={['owner', 'manager']}>
                <PlaceholderPage titleKey="nav.audit" />
              </RequireRole>
            ),
          },
          { path: '*', element: <Navigate to="/" replace /> },
        ],
      },
    ],
  },
]);
