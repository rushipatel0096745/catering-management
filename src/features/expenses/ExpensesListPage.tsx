import { useMemo, useState } from 'react';
import {
  FileImage,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router-dom';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/features/auth/useAuth';
import { useCategoriesList } from '@/features/settings/useSettings';
import { useVendorsList } from '@/features/vendors/useVendors';
import { formatDate } from '@/lib/format';
import { EXPENSE_PAY_MODE_KEY } from '@/lib/i18nKeys';
import { formatINR } from '@/lib/money';
import type { ExpensePayMode } from '@/types/database';
import { ReceiptViewerDialog } from './ReceiptViewerDialog';
import {
  useExpenseEventsPicker,
  useExpensesList,
  useSoftDeleteExpense,
  type ExpenseWithRelations,
} from './useExpenses';

const EXPENSE_MODES: ExpensePayMode[] = ['cash', 'online', 'cheque', 'credit'];

export function ExpensesListPage() {
  const { t } = useTranslation();
  const role = useAuth((s) => s.profile?.role);
  const isSupervisor = role === 'supervisor';
  const canEdit = role === 'owner' || role === 'manager' || role === 'accountant';

  const { data = [], isLoading, isError, error, refetch } = useExpensesList(isSupervisor);
  const { data: categories = [] } = useCategoriesList();
  const { data: vendors = [] } = useVendorsList();
  const { data: events = [] } = useExpenseEventsPicker(isSupervisor);
  const softDelete = useSoftDeleteExpense();

  const [searchParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const [fromDate, setFromDate] = useState(() => searchParams.get('fromDate') ?? '');
  const [toDate, setToDate] = useState(() => searchParams.get('toDate') ?? '');
  const [categoryId, setCategoryId] = useState(() => searchParams.get('categoryId') ?? '');
  const [vendorId, setVendorId] = useState(() => searchParams.get('vendorId') ?? '');
  const [eventId, setEventId] = useState(() => searchParams.get('eventId') ?? '');
  const [mode, setMode] = useState<string>(() => searchParams.get('mode') ?? '');
  const [overheadOnly, setOverheadOnly] = useState(() => searchParams.get('overheadOnly') === '1');

  const [viewingReceipt, setViewingReceipt] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<ExpenseWithRelations | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.filter((row) => {
      if (fromDate && row.paid_on < fromDate) return false;
      if (toDate && row.paid_on > toDate) return false;
      if (categoryId && row.category_id !== categoryId) return false;
      if (vendorId && row.vendor_id !== vendorId) return false;
      if (overheadOnly && row.event_id !== null) return false;
      if (!overheadOnly && eventId && row.event_id !== eventId) return false;
      if (mode && row.mode !== mode) return false;
      if (q && !(row.description?.toLowerCase().includes(q) ?? false)) return false;
      return true;
    });
  }, [data, fromDate, toDate, categoryId, vendorId, eventId, mode, overheadOnly, search]);

  const filteredTotalPaise = useMemo(
    () => filtered.reduce((sum, r) => sum + r.amount_paise, 0),
    [filtered],
  );

  const handleConfirmDelete = async () => {
    if (!deleting) return;
    try {
      await softDelete.mutateAsync({
        id: deleting.id,
        isStockPurchase: deleting.is_stock_purchase,
      });
      setDeleting(null);
    } catch {
      // Toast handled in hook
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{t('expenses.title')}</h1>
          {isSupervisor && (
            <p className="text-xs text-muted-foreground">
              {t('expenses.supervisorOwnOnly')}
            </p>
          )}
        </div>
        <Button asChild className="min-h-[44px]">
          <Link to="/expenses/new">
            <Plus className="h-4 w-4" />
            {t('expenses.addExpense')}
          </Link>
        </Button>
      </div>

      {/* Filtered total summary */}
      <Card className="p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm text-muted-foreground">
            {t('expenses.filteredTotal', { count: filtered.length })}
          </span>
          <span className="text-xl font-bold tabular-nums text-primary">
            {formatINR(filteredTotalPaise)}
          </span>
        </div>
      </Card>

      {/* Filters */}
      <Card className="p-3 space-y-3">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('expenses.searchDescription')}
              className="min-h-[44px] pl-9"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <Input
              type="date"
              aria-label={t('expenses.fromDate')}
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="min-h-[44px]"
            />
            <Input
              type="date"
              aria-label={t('expenses.toDate')}
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="min-h-[44px]"
            />
          </div>

          <select
            aria-label={t('expenses.category')}
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            className="flex min-h-[44px] w-full rounded-md border border-input bg-background px-3 text-sm"
          >
            <option value="">{t('expenses.allCategories')}</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            aria-label={t('expenses.mode')}
            value={mode}
            onChange={(e) => setMode(e.target.value)}
            className="flex min-h-[44px] w-full rounded-md border border-input bg-background px-3 text-sm"
          >
            <option value="">{t('expenses.allModes')}</option>
            {EXPENSE_MODES.map((m) => (
              <option key={m} value={m}>
                {t(EXPENSE_PAY_MODE_KEY[m])}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <select
            aria-label={t('expenses.vendor')}
            value={vendorId}
            onChange={(e) => setVendorId(e.target.value)}
            className="flex min-h-[44px] w-full rounded-md border border-input bg-background px-3 text-sm"
          >
            <option value="">{t('expenses.allVendors')}</option>
            {vendors.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name}
              </option>
            ))}
          </select>

          <select
            aria-label={t('expenses.event')}
            value={eventId}
            disabled={overheadOnly}
            onChange={(e) => setEventId(e.target.value)}
            className="flex min-h-[44px] w-full rounded-md border border-input bg-background px-3 text-sm disabled:opacity-50"
          >
            <option value="">{t('expenses.allEvents')}</option>
            {events.map((ev) => (
              <option key={ev.id} value={ev.id}>
                {ev.bill_no ? `#${ev.bill_no} · ` : ''}
                {ev.title || t('orders.title')}
              </option>
            ))}
          </select>

          <label className="flex min-h-[44px] items-center gap-2 rounded-md border border-input px-3 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={overheadOnly}
              onChange={(e) => setOverheadOnly(e.target.checked)}
              className="h-4 w-4"
            />
            <span>{t('expenses.overheadOnly')}</span>
          </label>
        </div>
      </Card>

      {/* States */}
      {isLoading ? (
        <div className="space-y-2">
          <div className="h-16 animate-pulse rounded-lg border bg-muted/40" />
          <div className="h-16 animate-pulse rounded-lg border bg-muted/40" />
        </div>
      ) : isError ? (
        <Card className="p-6 text-center">
          <p className="text-sm font-medium">
            {error instanceof Error ? error.message : t('common.loadError')}
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="mt-3"
            onClick={() => void refetch()}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            {t('common.retry')}
          </Button>
        </Card>
      ) : filtered.length === 0 ? (
        <Card className="p-8 text-center text-sm text-muted-foreground">
          {t('expenses.empty')}
        </Card>
      ) : (
        <>
          {/* Desktop table */}
          <Card className="hidden overflow-x-auto md:block">
            <table className="w-full text-sm">
              <thead className="border-b bg-muted/40 text-left text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-3 py-2.5">{t('expenses.date')}</th>
                  <th className="px-3 py-2.5">{t('expenses.category')}</th>
                  <th className="px-3 py-2.5">{t('expenses.vendor')}</th>
                  <th className="px-3 py-2.5">{t('expenses.event')}</th>
                  <th className="px-3 py-2.5 text-right">{t('expenses.amount')}</th>
                  <th className="px-3 py-2.5">{t('expenses.mode')}</th>
                  <th className="px-3 py-2.5 text-center">{t('expenses.receipt')}</th>
                  <th className="px-3 py-2.5">{t('expenses.addedBy')}</th>
                  {canEdit && (
                    <th className="px-3 py-2.5 text-right">{t('common.actions')}</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y">
                {filtered.map((row) => (
                  <tr key={row.id} className="hover:bg-muted/30">
                    <td className="whitespace-nowrap px-3 py-2.5">
                      {formatDate(row.paid_on)}
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span>{row.category_name ?? '—'}</span>
                        {row.is_stock_purchase && (
                          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-800">
                            {t('inventory.stockPurchaseBadge')}
                          </span>
                        )}
                      </div>
                      {row.description && (
                        <div className="text-xs text-muted-foreground line-clamp-1">
                          {row.description}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-2.5">
                      {row.vendor_id && row.vendor_name ? (
                        canEdit ? (
                          <Link
                            to={`/vendors/${row.vendor_id}`}
                            className="font-medium text-primary hover:underline"
                          >
                            {row.vendor_name}
                          </Link>
                        ) : (
                          row.vendor_name
                        )
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="px-3 py-2.5">
                      {row.event_id ? (
                        <Link
                          to={`/orders/${row.event_id}`}
                          className="text-primary hover:underline"
                        >
                          {row.event_bill_no ? `#${row.event_bill_no} · ` : ''}
                          {row.event_title || t('orders.title')}
                        </Link>
                      ) : (
                        <span className="text-muted-foreground">
                          {t('expenses.overhead')}
                        </span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-right font-semibold tabular-nums">
                      {formatINR(row.amount_paise)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5">
                      {t(EXPENSE_PAY_MODE_KEY[row.mode])}
                    </td>
                    <td className="px-3 py-2.5 text-center">
                      {row.receipt_path ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label={t('expenses.viewReceipt')}
                          onClick={() => setViewingReceipt(row.receipt_path)}
                        >
                          <FileImage className="h-4 w-4 text-primary" />
                        </Button>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-muted-foreground">
                      {row.added_by_name || '—'}
                    </td>
                    {canEdit && (
                      <td className="whitespace-nowrap px-3 py-2.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          {!row.is_stock_purchase && (
                            <Button asChild variant="ghost" size="sm">
                              <Link to={`/expenses/${row.id}/edit`}>
                                <Pencil className="h-3.5 w-3.5" />
                                {t('common.edit')}
                              </Link>
                            </Button>
                          )}
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="text-destructive hover:text-destructive"
                            onClick={() => setDeleting(row)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            {t('common.delete')}
                          </Button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>

          {/* Mobile cards */}
          <div className="space-y-2.5 md:hidden">
            {filtered.map((row) => (
              <Card key={row.id} className="p-3.5 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold">
                      {row.category_name ?? '—'}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {formatDate(row.paid_on)} · {t(EXPENSE_PAY_MODE_KEY[row.mode])}
                    </p>
                  </div>
                  <p className="text-base font-bold tabular-nums">
                    {formatINR(row.amount_paise)}
                  </p>
                </div>

                <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
                  <span>
                    {row.event_id ? (
                      <Link
                        to={`/orders/${row.event_id}`}
                        className="text-primary hover:underline"
                      >
                        {row.event_bill_no ? `#${row.event_bill_no} · ` : ''}
                        {row.event_title || t('orders.title')}
                      </Link>
                    ) : (
                      t('expenses.overhead')
                    )}
                  </span>
                  {row.vendor_id && row.vendor_name && (
                    <span>
                      ·{' '}
                      {canEdit ? (
                        <Link
                          to={`/vendors/${row.vendor_id}`}
                          className="text-primary hover:underline"
                        >
                          {row.vendor_name}
                        </Link>
                      ) : (
                        row.vendor_name
                      )}
                    </span>
                  )}
                  {row.added_by_name && <span>· {row.added_by_name}</span>}
                </div>

                {row.description && (
                  <p className="text-xs text-muted-foreground">{row.description}</p>
                )}

                {(row.receipt_path || canEdit) && (
                  <div className="flex flex-wrap items-center justify-end gap-1 border-t pt-2">
                    {row.receipt_path && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="min-h-[44px]"
                        onClick={() => setViewingReceipt(row.receipt_path)}
                      >
                        <FileImage className="h-4 w-4" />
                        {t('expenses.viewReceipt')}
                      </Button>
                    )}
                    {canEdit && (
                      <>
                        {!row.is_stock_purchase && (
                          <Button asChild variant="ghost" size="sm" className="min-h-[44px]">
                            <Link to={`/expenses/${row.id}/edit`}>
                              <Pencil className="h-4 w-4" />
                              {t('common.edit')}
                            </Link>
                          </Button>
                        )}
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="min-h-[44px] text-destructive hover:text-destructive"
                          onClick={() => setDeleting(row)}
                        >
                          <Trash2 className="h-4 w-4" />
                          {t('common.delete')}
                        </Button>
                      </>
                    )}
                  </div>
                )}
              </Card>
            ))}
          </div>
        </>
      )}

      <ReceiptViewerDialog
        receiptPath={viewingReceipt}
        open={Boolean(viewingReceipt)}
        onOpenChange={(open) => {
          if (!open) setViewingReceipt(null);
        }}
      />

      {canEdit && (
        <ConfirmDialog
          open={Boolean(deleting)}
          onOpenChange={(open) => {
            if (!open) setDeleting(null);
          }}
          title={t('expenses.deleteTitle')}
          description={t('expenses.deleteConfirm', {
            amount: deleting ? formatINR(deleting.amount_paise) : '',
          })}
          confirmLabel={t('common.delete')}
          loading={softDelete.isPending}
          onConfirm={() => void handleConfirmDelete()}
        />
      )}
    </div>
  );
}
