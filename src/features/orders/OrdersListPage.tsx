import { useMemo, useState } from 'react';
import { MoreVertical, Plus, Zap } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { type DataTableColumn } from '@/components/common/DataTable';
import { EmptyState } from '@/components/common/EmptyState';
import { ListToolbar } from '@/components/common/ListToolbar';
import { MoneyText } from '@/components/common/MoneyText';
import { PageHeader } from '@/components/common/PageHeader';
import { ResponsiveList } from '@/components/common/ResponsiveList';
import { StatusBadge } from '@/components/common/StatusBadge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/features/auth/useAuth';
import { useBusinessSettings } from '@/features/settings/useSettings';
import { formatDate } from '@/lib/format';
import { EVENT_STATUS_KEY } from '@/lib/i18nKeys';
import type { EventStatus } from '@/types/database';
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
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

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
        `${billPrefix}${row.bill_no}`.toLowerCase().includes(q) ||
        String(row.bill_no).includes(q)
      );
    });
  }, [data, search, statusFilter, fromDate, toDate, billPrefix]);

  const statusChips = [
    { value: 'all', label: t('orders.allStatuses') },
    ...ALL_STATUSES.map((s) => ({ value: s, label: t(EVENT_STATUS_KEY[s]) })),
  ];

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
      cell: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: 'bill_total',
      header: t('orders.billTotal'),
      className: 'text-right',
      cell: (row) => <MoneyText paise={row.bill_total_paise} />,
    },
    {
      key: 'received',
      header: t('orders.received'),
      className: 'text-right',
      cell: (row) => <MoneyText paise={row.received_paise} tone="received" />,
    },
    {
      key: 'due',
      header: t('orders.due'),
      className: 'text-right',
      cell: (row) => (
        <MoneyText paise={row.due_paise} tone={row.due_paise > 0 ? 'due' : 'default'} />
      ),
    },
    {
      key: 'actions',
      header: '',
      className: 'w-10 text-right',
      cell: (row) => (
        <div className="relative inline-block">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={t('common.actions')}
            onClick={() => setOpenMenuId((prev) => (prev === row.event_id ? null : row.event_id))}
          >
            <MoreVertical className="h-4 w-4" />
          </Button>
          {openMenuId === row.event_id && (
            <div
              className="absolute right-0 top-10 z-30 min-w-32 rounded-md border bg-popover p-1 text-left shadow-md"
              onMouseLeave={() => setOpenMenuId(null)}
            >
              <Link
                to={`/orders/${row.event_id}`}
                onClick={() => setOpenMenuId(null)}
                className="block rounded px-3 py-1.5 text-sm hover:bg-muted"
              >
                {t('calendar.openOrder')}
              </Link>
              {canCreate && (
                <Link
                  to={`/orders/${row.event_id}/edit`}
                  onClick={() => setOpenMenuId(null)}
                  className="block rounded px-3 py-1.5 text-sm hover:bg-muted"
                >
                  {t('common.edit')}
                </Link>
              )}
            </div>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <PageHeader
        title={t('orders.title')}
        actions={
          canCreate && (
            <>
              <Button asChild variant="outline" size="sm">
                <Link to="/orders/new?mode=direct">
                  <Zap className="h-4 w-4" />
                  {t('orders.directOrder')}
                </Link>
              </Button>
              <Button asChild size="sm">
                <Link to="/orders/new">
                  <Plus className="h-4 w-4" />
                  {t('orders.newOrder')}
                </Link>
              </Button>
            </>
          )
        }
      />

      <ListToolbar
        search={search}
        onSearchChange={(v) => updateParam('q', v)}
        searchPlaceholder={t('orders.searchPlaceholder')}
        chips={statusChips}
        activeChip={statusFilter}
        onChipChange={(v) => updateParam('status', v)}
        extra={
          <div className="flex items-center gap-2">
            <Input
              type="date"
              aria-label={t('orders.fromDate')}
              value={fromDate}
              onChange={(e) => updateParam('from', e.target.value)}
              className="w-36"
            />
            <Input
              type="date"
              aria-label={t('orders.toDate')}
              value={toDate}
              onChange={(e) => updateParam('to', e.target.value)}
              className="w-36"
            />
          </div>
        }
      />

      {isLoading ? (
        <div className="space-y-2">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-20 animate-pulse rounded-lg border bg-muted/40" />
          ))}
        </div>
      ) : isError ? (
        <Card>
          <CardContent className="flex items-center justify-between p-4 text-sm text-destructive">
            <span>{error instanceof Error ? error.message : t('common.loadError')}</span>
            <Button type="button" variant="outline" size="sm" onClick={() => void refetch()}>
              {t('common.retry')}
            </Button>
          </CardContent>
        </Card>
      ) : (
        <ResponsiveList
          data={filtered}
          columns={columns}
          getRowId={(r) => r.event_id}
          emptyState={
            <EmptyState
              message={t('orders.empty')}
              action={
                canCreate && (
                  <Button onClick={() => navigate('/orders/new')}>
                    <Plus className="h-4 w-4" />
                    {t('orders.newOrder')}
                  </Button>
                )
              }
            />
          }
          renderCard={(row) => (
            <Link
              to={`/orders/${row.event_id}`}
              className="block rounded-lg border bg-card p-3.5 shadow-sm transition-colors hover:bg-muted/30 space-y-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <span className="font-mono font-semibold text-primary">
                      {billPrefix}
                      {row.bill_no}
                    </span>
                    <span>·</span>
                    <span>{formatDate(row.event_date)}</span>
                  </div>
                  <p className="truncate font-semibold">{row.title || t('orders.title')}</p>
                  {row.client_name && (
                    <p className="truncate text-xs text-muted-foreground">{row.client_name}</p>
                  )}
                </div>
                <StatusBadge status={row.status} />
              </div>

              <div className="flex items-center justify-between border-t pt-2 text-xs">
                <span className="text-muted-foreground">
                  {t('orders.billTotal')}: <MoneyText paise={row.bill_total_paise} />
                </span>
                <span>
                  {t('orders.due')}:{' '}
                  <MoneyText paise={row.due_paise} tone={row.due_paise > 0 ? 'due' : 'default'} />
                </span>
              </div>
            </Link>
          )}
        />
      )}
    </div>
  );
}
