import { useMemo } from 'react';
import { Plus, Zap } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { DataTable, type DataTableColumn } from '@/components/common/DataTable';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/features/auth/useAuth';
import { useBusinessSettings } from '@/features/settings/useSettings';
import { formatDate } from '@/lib/format';
import { EVENT_STATUS_KEY } from '@/lib/i18nKeys';
import { formatINR } from '@/lib/money';
import type { EventStatus } from '@/types/database';
import { OrderStatusBadge } from './OrderStatusBadge';
import { useOrdersList, type OrderListRow } from './useOrders';

const ALL_STATUSES: EventStatus[] = [
  'enquiry',
  'quotation',
  'confirmed',
  'in_progress',
  'completed',
  'settled',
  'cancelled',
];

export function OrdersListPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const role = useAuth((s) => s.profile?.role);
  const canCreate = role === 'owner' || role === 'manager';

  const { data = [], isLoading, isError, error, refetch } = useOrdersList();
  const { data: biz } = useBusinessSettings();
  const billPrefix = biz?.bill_prefix ?? 'BILL-';

  const [searchParams, setSearchParams] = useSearchParams();
  const search = searchParams.get('q') ?? '';
  const statusFilter = (searchParams.get('status') as 'all' | EventStatus) || 'all';
  const fromDate = searchParams.get('from') ?? '';
  const toDate = searchParams.get('to') ?? '';

  const updateParam = (key: string, val: string) => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (!val || (key === 'status' && val === 'all')) {
          next.delete(key);
        } else {
          next.set(key, val);
        }
        return next;
      },
      { replace: true },
    );
  };

  const setSearch = (v: string) => updateParam('q', v);
  const setStatusFilter = (v: 'all' | EventStatus) => updateParam('status', v);
  const setFromDate = (v: string) => updateParam('from', v);
  const setToDate = (v: string) => updateParam('to', v);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.filter((row) => {
      if (statusFilter !== 'all' && row.status !== statusFilter) return false;
      if (fromDate && row.event_date < fromDate) return false;
      if (toDate && row.event_date > toDate) return false;
      if (!q) return true;
      return (
        (row.title?.toLowerCase().includes(q) ?? false) ||
        (row.client_name?.toLowerCase().includes(q) ?? false) ||
        `${billPrefix}${row.bill_no}`.toLowerCase().includes(q)
      );
    });
  }, [data, search, statusFilter, fromDate, toDate, billPrefix]);

  const columns: DataTableColumn<OrderListRow>[] = [
    {
      key: 'bill_no',
      header: t('orders.billNo'),
      cell: (row) => (
        <Link
          to={`/orders/${row.event_id}`}
          className="font-mono text-xs font-semibold text-primary hover:underline"
        >
          {billPrefix}
          {row.bill_no}
        </Link>
      ),
    },
    {
      key: 'date',
      header: t('orders.date'),
      cell: (row) => <span className="whitespace-nowrap">{formatDate(row.event_date)}</span>,
    },
    {
      key: 'title',
      header: t('orders.titleAndClient'),
      cell: (row) => (
        <Link to={`/orders/${row.event_id}`} className="block hover:underline">
          <p className="font-medium">{row.title || t('orders.title')}</p>
          {row.client_name && (
            <p className="text-xs text-muted-foreground">{row.client_name}</p>
          )}
        </Link>
      ),
    },
    {
      key: 'status',
      header: t('common.status'),
      cell: (row) => <OrderStatusBadge status={row.status} />,
    },
    {
      key: 'bill_total',
      header: t('orders.billTotal'),
      className: 'text-right tabular-nums font-medium',
      cell: (row) => formatINR(row.bill_total_paise),
    },
    {
      key: 'received',
      header: t('orders.received'),
      className: 'text-right tabular-nums text-emerald-700',
      cell: (row) => formatINR(row.received_paise),
    },
    {
      key: 'due',
      header: t('orders.due'),
      className: 'text-right tabular-nums font-medium',
      cell: (row) => formatINR(row.due_paise),
    },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold tracking-tight">{t('orders.title')}</h1>
        {canCreate && (
          <div className="flex items-center gap-2">
            <Button asChild variant="outline">
              <Link to="/orders/new?mode=direct">
                <Zap className="h-4 w-4" />
                {t('orders.directOrder')}
              </Link>
            </Button>
            <Button asChild>
              <Link to="/orders/new">
                <Plus className="h-4 w-4" />
                {t('orders.newOrder')}
              </Link>
            </Button>
          </div>
        )}
      </div>

      <DataTable
        data={filtered}
        columns={columns}
        getRowId={(r) => r.event_id}
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder={t('orders.searchPlaceholder')}
        isLoading={isLoading}
        isError={isError}
        errorMessage={error instanceof Error ? error.message : undefined}
        onRetry={() => void refetch()}
        emptyTitle={t('orders.empty')}
        toolbar={
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label={t('common.status')}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | EventStatus)}
              className="h-10 rounded-md border border-input bg-background px-2.5 text-sm"
            >
              <option value="all">{t('orders.allStatuses')}</option>
              {ALL_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {t(EVENT_STATUS_KEY[s])}
                </option>
              ))}
            </select>
            <div className="flex items-center gap-1.5">
              <Input
                type="date"
                aria-label={t('orders.fromDate')}
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="h-10 w-36 text-sm"
              />
              <span className="text-xs text-muted-foreground">–</span>
              <Input
                type="date"
                aria-label={t('orders.toDate')}
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="h-10 w-36 text-sm"
              />
            </div>
          </div>
        }
        renderMobileCard={(row) => (
          <Card
            onClick={() => navigate(`/orders/${row.event_id}`)}
            className="space-y-2 p-3.5 cursor-pointer hover:bg-muted/20"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <span className="font-mono text-xs font-semibold text-primary">
                  {billPrefix}
                  {row.bill_no}
                </span>
                <p className="truncate font-semibold">
                  {row.title || t('orders.title')}
                </p>
                {row.client_name && (
                  <p className="truncate text-xs text-muted-foreground">
                    {row.client_name}
                  </p>
                )}
              </div>
              <OrderStatusBadge status={row.status} />
            </div>

            <div className="flex items-center justify-between border-t pt-2 text-xs">
              <span className="text-muted-foreground">{formatDate(row.event_date)}</span>
              <div className="flex items-center gap-3 tabular-nums">
                <span>
                  {t('orders.billTotal')}:{' '}
                  <strong>{formatINR(row.bill_total_paise)}</strong>
                </span>
                <span>
                  {t('orders.due')}: <strong>{formatINR(row.due_paise)}</strong>
                </span>
              </div>
            </div>
          </Card>
        )}
      />
    </div>
  );
}
