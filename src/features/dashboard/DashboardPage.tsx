import { useState } from 'react';
import {
  AlertCircle,
  CalendarDays,
  ClipboardCheck,
  Plus,
  Receipt,
  RefreshCw,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/features/auth/useAuth';
import { useTodayCashBankBalances } from '@/features/cashbook/useCashbook';
import { OrderStatusBadge } from '@/features/orders/OrderStatusBadge';
import { todayIsoLocal } from '@/features/calendar/calendarUtils';
import { formatDate, formatTime } from '@/lib/format';
import { formatINR } from '@/lib/money';
import { cn } from '@/lib/utils';
import { useOfficeDashboard, useSupervisorDashboard } from './useDashboard';

function currentMonthYm(): string {
  return new Date().toISOString().slice(0, 7);
}

export function DashboardPage() {
  const { t } = useTranslation();
  const role = useAuth((s) => s.profile?.role);
  const isSupervisor = role === 'supervisor';
  const canCreateOrder = role === 'owner' || role === 'manager';

  const [monthYm, setMonthYm] = useState(currentMonthYm);

  const office = useOfficeDashboard(monthYm, !isSupervisor);
  const cashBank = useTodayCashBankBalances(!isSupervisor);
  const supervisor = useSupervisorDashboard(isSupervisor);

  if (isSupervisor) {
    const events = supervisor.data ?? [];
    return (
      <div className="mx-auto max-w-4xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-2xl font-bold tracking-tight">{t('nav.dashboard')}</h1>
          <div className="flex flex-wrap gap-2">
            <Button asChild size="sm">
              <Link to="/attendance">
                <ClipboardCheck className="h-4 w-4" />
                {t('dashboard.markAttendance')}
              </Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link to="/expenses/new">
                <Receipt className="h-4 w-4" />
                {t('dashboard.addExpense')}
              </Link>
            </Button>
          </div>
        </div>

        {supervisor.isLoading ? (
          <div className="space-y-2">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-20 animate-pulse rounded-lg border bg-muted/40" />
            ))}
          </div>
        ) : supervisor.isError ? (
          <Card>
            <CardContent className="flex items-center justify-between p-4 text-sm text-destructive">
              <span>
                {supervisor.error instanceof Error
                  ? supervisor.error.message
                  : t('common.loadError')}
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void supervisor.refetch()}
              >
                <RefreshCw className="h-3.5 w-3.5" />
                {t('common.retry')}
              </Button>
            </CardContent>
          </Card>
        ) : events.length === 0 ? (
          <Card>
            <CardContent className="p-6 text-center text-sm text-muted-foreground">
              {t('dashboard.noUpcomingEvents')}
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-2">
            {events.map((ev) => (
              <Card key={ev.id}>
                <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        to={`/calendar?date=${ev.event_date}`}
                        className="text-xs font-medium text-primary hover:underline"
                      >
                        {formatDate(ev.event_date)}
                        {ev.event_time ? ` · ${formatTime(ev.event_time)}` : ''}
                      </Link>
                      <OrderStatusBadge status={ev.status} />
                    </div>
                    <Link
                      to={`/orders/${ev.id}`}
                      className="block font-semibold hover:underline"
                    >
                      {ev.title || ev.event_type || t('orders.untitled')}
                    </Link>
                    {ev.venue && (
                      <p className="text-xs text-muted-foreground">{ev.venue}</p>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button asChild size="sm" variant="outline">
                      <Link to={`/attendance?eventId=${ev.id}`}>
                        <ClipboardCheck className="h-3.5 w-3.5" />
                        {t('dashboard.markAttendance')}
                      </Link>
                    </Button>
                    <Button asChild size="sm" variant="outline">
                      <Link to="/expenses/new">
                        <Receipt className="h-3.5 w-3.5" />
                        {t('dashboard.addExpense')}
                      </Link>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    );
  }

  const d = office.data;

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-bold tracking-tight">{t('nav.dashboard')}</h1>
          <Input
            type="month"
            aria-label={t('dashboard.selectMonth')}
            value={monthYm}
            onChange={(e) => {
              if (e.target.value) setMonthYm(e.target.value);
            }}
            className="h-9 w-auto text-sm"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          {canCreateOrder && (
            <Button asChild size="sm">
              <Link to="/orders/new">
                <Plus className="h-4 w-4" />
                {t('dashboard.newOrder')}
              </Link>
            </Button>
          )}
          <Button asChild variant="outline" size="sm">
            <Link to="/expenses/new">
              <Receipt className="h-4 w-4" />
              {t('dashboard.addExpense')}
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link to="/attendance">
              <ClipboardCheck className="h-4 w-4" />
              {t('dashboard.markAttendance')}
            </Link>
          </Button>
        </div>
      </div>

      {office.isLoading ? (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 animate-pulse rounded-lg border bg-muted/40" />
          ))}
        </div>
      ) : office.isError ? (
        <Card>
          <CardContent className="flex items-center justify-between p-4 text-sm text-destructive">
            <span>
              {office.error instanceof Error ? office.error.message : t('common.loadError')}
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void office.refetch()}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              {t('common.retry')}
            </Button>
          </CardContent>
        </Card>
      ) : d ? (
        <>
          {/* Today first */}
          {(() => {
            const today = todayIsoLocal();
            const todayEvents = d.upcomingEvents.filter((ev) => ev.event_date === today);
            return (
              <Card className="border-primary/30 bg-accent/20">
                <CardHeader className="pb-2 flex flex-row items-center justify-between gap-2">
                  <CardTitle className="flex items-center gap-2 text-base">
                    <CalendarDays className="h-4 w-4 text-primary" />
                    {t('dashboard.todayTitle')}
                  </CardTitle>
                  <Link to="/calendar" className="text-xs font-medium text-primary hover:underline">
                    {t('calendar.viewInCalendar')}
                  </Link>
                </CardHeader>
                <CardContent>
                  {todayEvents.length === 0 ? (
                    <p className="text-sm text-muted-foreground">{t('dashboard.noEventsToday')}</p>
                  ) : (
                    <div className="divide-y">
                      {todayEvents.map((ev) => (
                        <div key={ev.event_id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <Link to={`/orders/${ev.event_id}`} className="font-semibold hover:underline">
                                {ev.title || `#${ev.bill_no}`}
                              </Link>
                              <OrderStatusBadge status={ev.status} />
                            </div>
                            {ev.client_name && (
                              <p className="text-xs text-muted-foreground">{ev.client_name}</p>
                            )}
                          </div>
                          <div className="flex items-center gap-2">
                            <Button asChild size="sm" variant="outline">
                              <Link to={`/attendance?eventId=${ev.event_id}`}>
                                {t('dashboard.markAttendance')}
                              </Link>
                            </Button>
                            <Button asChild size="sm">
                              <Link to={`/orders/${ev.event_id}`}>
                                {t('calendar.openOrder')}
                              </Link>
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })()}

          {/* KPI cards */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground">{t('dashboard.billed')}</p>
                <p className="mt-1 text-xl font-bold tabular-nums">
                  {formatINR(d.billedPaise)}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground">{t('dashboard.received')}</p>
                <p className="mt-1 text-xl font-bold text-emerald-700 tabular-nums">
                  {formatINR(d.receivedPaise)}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground">{t('dashboard.spent')}</p>
                <p className="mt-1 text-xl font-bold tabular-nums">
                  {formatINR(d.expensesPaise)}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground">{t('dashboard.profit')}</p>
                <p
                  className={cn(
                    'mt-1 text-xl font-bold tabular-nums',
                    d.profitPaise < 0 ? 'text-destructive' : 'text-emerald-700',
                  )}
                >
                  {formatINR(d.profitPaise)}
                </p>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  {t('dashboard.profitStockNote')}
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Cash & Bank balances as of today */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Link to="/cashbook" className="block">
              <Card className="border-emerald-200 bg-emerald-50/40 transition-colors hover:border-primary/50">
                <CardContent className="p-4">
                  <p className="text-xs text-muted-foreground">{t('dashboard.cashInHand')}</p>
                  <p className="mt-1 text-xl font-bold text-emerald-800 tabular-nums">
                    {formatINR(cashBank.data?.cash_paise ?? 0)}
                  </p>
                </CardContent>
              </Card>
            </Link>
            <Link to="/cashbook" className="block">
              <Card className="border-sky-200 bg-sky-50/40 transition-colors hover:border-primary/50">
                <CardContent className="p-4">
                  <p className="text-xs text-muted-foreground">{t('dashboard.bankBalance')}</p>
                  <p className="mt-1 text-xl font-bold text-sky-800 tabular-nums">
                    {formatINR(cashBank.data?.bank_paise ?? 0)}
                  </p>
                </CardContent>
              </Card>
            </Link>
          </div>

          {/* Money owed cards */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Link to="/orders" className="block">
              <Card className="transition-colors hover:border-primary/50">
                <CardContent className="p-4">
                  <p className="text-xs text-muted-foreground">{t('dashboard.clientDues')}</p>
                  <p className="mt-1 text-lg font-semibold text-amber-700 tabular-nums">
                    {formatINR(d.clientDuesPaise)}
                  </p>
                </CardContent>
              </Card>
            </Link>
            <Link to="/vendors" className="block">
              <Card className="transition-colors hover:border-primary/50">
                <CardContent className="p-4">
                  <p className="text-xs text-muted-foreground">{t('dashboard.vendorPayable')}</p>
                  <p className="mt-1 text-lg font-semibold text-amber-700 tabular-nums">
                    {formatINR(d.vendorPayablePaise)}
                  </p>
                </CardContent>
              </Card>
            </Link>
            <Link to="/staff" className="block">
              <Card className="transition-colors hover:border-primary/50">
                <CardContent className="p-4">
                  <p className="text-xs text-muted-foreground">{t('dashboard.staffDues')}</p>
                  <p className="mt-1 text-lg font-semibold text-amber-700 tabular-nums">
                    {formatINR(d.staffDuesPaise)}
                  </p>
                </CardContent>
              </Card>
            </Link>
          </div>

          {/* Upcoming events & Needs attention */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader className="pb-2 flex flex-row items-center justify-between gap-2">
                <CardTitle className="flex items-center gap-2 text-base">
                  <CalendarDays className="h-4 w-4" />
                  {t('dashboard.upcomingEvents')}
                </CardTitle>
                <Link
                  to="/calendar"
                  className="text-xs font-medium text-primary hover:underline"
                >
                  {t('calendar.viewInCalendar')}
                </Link>
              </CardHeader>
              <CardContent>
                {d.upcomingEvents.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    {t('dashboard.noUpcomingEvents')}
                  </p>
                ) : (
                  <div className="divide-y">
                    {d.upcomingEvents.map((ev) => (
                      <div
                        key={ev.event_id}
                        className="flex items-center justify-between gap-2 py-2.5 text-sm hover:bg-muted/30"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <Link
                              to={`/calendar?date=${ev.event_date}`}
                              className="text-xs text-primary hover:underline tabular-nums"
                            >
                              {formatDate(ev.event_date)}
                            </Link>
                            <OrderStatusBadge status={ev.status} />
                          </div>
                          <Link
                            to={`/orders/${ev.event_id}`}
                            className="block truncate font-medium hover:underline"
                          >
                            {ev.title || `#${ev.bill_no}`}
                          </Link>
                          {ev.client_name && (
                            <p className="truncate text-xs text-muted-foreground">
                              {ev.client_name}
                            </p>
                          )}
                        </div>
                        <span className="shrink-0 font-semibold tabular-nums">
                          {formatINR(ev.due_paise)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-base">
                  <AlertCircle className="h-4 w-4 text-amber-600" />
                  {t('dashboard.needsAttention')}
                </CardTitle>
              </CardHeader>
              <CardContent>
                {d.needsAttention.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    {t('dashboard.noAttention')}
                  </p>
                ) : (
                  <div className="divide-y">
                    {d.needsAttention.map((ev) => (
                      <Link
                        key={ev.event_id}
                        to={`/orders/${ev.event_id}`}
                        className="flex items-center justify-between gap-2 py-2.5 text-sm hover:bg-muted/30"
                      >
                        <div className="min-w-0">
                          <p className="text-xs text-muted-foreground tabular-nums">
                            {formatDate(ev.event_date)} · #{ev.bill_no}
                          </p>
                          <p className="truncate font-medium">
                            {ev.title || `#${ev.bill_no}`}
                          </p>
                          {ev.client_name && (
                            <p className="truncate text-xs text-muted-foreground">
                              {ev.client_name}
                            </p>
                          )}
                        </div>
                        <span className="shrink-0 font-semibold text-amber-700 tabular-nums">
                          {formatINR(ev.due_paise)}
                        </span>
                      </Link>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </>
      ) : null}
    </div>
  );
}
