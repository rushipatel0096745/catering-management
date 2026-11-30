import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, ArrowLeft, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router-dom';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { FormDialog } from '@/components/common/FormDialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/features/auth/useAuth';
import { useExpenseEventsPicker } from '@/features/expenses/useExpenses';
import { formatDate } from '@/lib/format';
import { STOCK_MOVE_TYPE_KEY } from '@/lib/i18nKeys';
import { formatINR } from '@/lib/money';
import type { StockMoveType } from '@/types/database';
import {
  useCreateStockMovements,
  useItemsList,
  useSoftDeleteStockMovement,
  useStockBalance,
  useStockMovements,
  useStockValue,
  type OfficeMovementRow,
} from './useInventory';

interface IssueLineDraft {
  item_id: string;
  qty: string;
}

export function MovementsPage() {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const role = useAuth((s) => s.profile?.role);
  const isSupervisor = role === 'supervisor';
  const canAdjustOrDelete = role === 'owner' || role === 'manager';
  const canWrite = role !== 'accountant';

  const { data: items = [] } = useItemsList();
  const { data: balances = [] } = useStockBalance();
  const { data: stockValues = [] } = useStockValue(!isSupervisor);
  const { data: events = [] } = useExpenseEventsPicker(isSupervisor);
  const movQuery = useStockMovements(isSupervisor);
  const createMovements = useCreateStockMovements();
  const softDelete = useSoftDeleteStockMovement();

  const itemById = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);
  const balanceByItem = useMemo(
    () => new Map(balances.map((b) => [b.item_id, Number(b.balance)])),
    [balances],
  );
  const avgCostByItem = useMemo(
    () => new Map(stockValues.map((v) => [v.item_id, v.avg_cost_paise])),
    [stockValues],
  );

  // Filters
  const [itemFilter, setItemFilter] = useState('');
  const [eventFilter, setEventFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | StockMoveType>('all');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const filtered = useMemo(() => {
    return (movQuery.data ?? []).filter((m) => {
      if (itemFilter && m.item_id !== itemFilter) return false;
      if (eventFilter && m.event_id !== eventFilter) return false;
      if (typeFilter !== 'all' && m.move_type !== typeFilter) return false;
      if (fromDate && m.move_date < fromDate) return false;
      if (toDate && m.move_date > toDate) return false;
      return true;
    });
  }, [movQuery.data, itemFilter, eventFilter, typeFilter, fromDate, toDate]);

  // Multi-item Issue dialog
  const [issueOpen, setIssueOpen] = useState(false);
  const [issueEventId, setIssueEventId] = useState('');
  const [issueDate, setIssueDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [issueNote, setIssueNote] = useState('');
  const [issueLines, setIssueLines] = useState<IssueLineDraft[]>([]);

  const openIssueDialog = (prefillEventId = '') => {
    setIssueEventId(prefillEventId);
    setIssueDate(new Date().toISOString().slice(0, 10));
    setIssueNote('');
    const active = items.filter((i) => i.active);
    setIssueLines(active[0] ? [{ item_id: active[0].id, qty: '' }] : []);
    setIssueOpen(true);
  };

  useEffect(() => {
    if (
      searchParams.get('action') === 'issue' &&
      canWrite &&
      items.length > 0 &&
      !issueOpen
    ) {
      openIssueDialog(searchParams.get('eventId') ?? '');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, items.length]);

  const handleSaveIssue = async (e: React.FormEvent) => {
    e.preventDefault();
    const valid = issueLines.filter((l) => l.item_id && Number(l.qty) > 0);
    if (valid.length === 0) return;
    await createMovements.mutateAsync(
      valid.map((l) => ({
        item_id: l.item_id,
        event_id: issueEventId || null,
        move_type: 'issue' as const,
        qty: Number(l.qty),
        move_date: issueDate,
        note: issueNote.trim() || null,
      })),
    );
    setIssueOpen(false);
  };

  // Single Return / Wastage / Adjustment dialog
  const [singleType, setSingleType] = useState<'return' | 'wastage' | 'adjustment' | null>(null);
  const [sItemId, setSItemId] = useState('');
  const [sEventId, setSEventId] = useState('');
  const [sQty, setSQty] = useState('');
  const [sDate, setSDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [sNote, setSNote] = useState('');

  const openSingleDialog = (type: 'return' | 'wastage' | 'adjustment') => {
    setSingleType(type);
    const active = items.filter((i) => i.active);
    setSItemId(active[0]?.id ?? '');
    setSEventId('');
    setSQty('');
    setSDate(new Date().toISOString().slice(0, 10));
    setSNote('');
  };

  const handleSaveSingle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!singleType || !sItemId) return;
    const qty = Number(sQty);
    if (!Number.isFinite(qty) || qty === 0) return;
    if (singleType !== 'adjustment' && qty <= 0) return;
    if (singleType === 'adjustment' && !sNote.trim()) return;

    await createMovements.mutateAsync({
      item_id: sItemId,
      event_id: sEventId || null,
      move_type: singleType,
      qty,
      move_date: sDate,
      note: sNote.trim() || null,
    });
    setSingleType(null);
  };

  const [deletingId, setDeletingId] = useState<string | null>(null);

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Button asChild variant="ghost" size="icon">
            <Link to="/inventory" aria-label={t('common.back')}>
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <h1 className="text-2xl font-bold tracking-tight">{t('nav.stockMovements')}</h1>
        </div>

        {canWrite && (
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" onClick={() => openIssueDialog()}>
              <Plus className="h-4 w-4" />
              {t('inventory.issueStock')}
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={() => openSingleDialog('return')}>
              {t('inventory.moveTypes.return')}
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={() => openSingleDialog('wastage')}>
              {t('inventory.moveTypes.wastage')}
            </Button>
            {canAdjustOrDelete && (
              <Button type="button" variant="outline" size="sm" onClick={() => openSingleDialog('adjustment')}>
                {t('inventory.moveTypes.adjustment')}
              </Button>
            )}
          </div>
        )}
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="flex flex-wrap items-center gap-2 p-3">
          <select
            aria-label={t('inventory.item')}
            value={itemFilter}
            onChange={(e) => setItemFilter(e.target.value)}
            className="h-9 rounded-md border border-input bg-background px-2.5 text-sm"
          >
            <option value="">{t('inventory.allItems')}</option>
            {items.map((it) => (
              <option key={it.id} value={it.id}>
                {it.name_en}
              </option>
            ))}
          </select>

          <select
            aria-label={t('expenses.event')}
            value={eventFilter}
            onChange={(e) => setEventFilter(e.target.value)}
            className="h-9 rounded-md border border-input bg-background px-2.5 text-sm"
          >
            <option value="">{t('inventory.allEvents')}</option>
            {events.map((ev) => (
              <option key={ev.id} value={ev.id}>
                {formatDate(ev.event_date)} — {ev.title || `#${ev.bill_no}`}
              </option>
            ))}
          </select>

          <select
            aria-label={t('inventory.moveType')}
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as 'all' | StockMoveType)}
            className="h-9 rounded-md border border-input bg-background px-2.5 text-sm"
          >
            <option value="all">{t('staff.ledger.allTypes')}</option>
            {(['purchase', 'issue', 'return', 'wastage', 'adjustment'] as const).map((mt) => (
              <option key={mt} value={mt}>
                {t(STOCK_MOVE_TYPE_KEY[mt])}
              </option>
            ))}
          </select>

          <Input
            type="date"
            aria-label={t('common.fromDate')}
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="h-9 w-auto text-sm"
          />
          <Input
            type="date"
            aria-label={t('common.toDate')}
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="h-9 w-auto text-sm"
          />
        </CardContent>
      </Card>

      {/* Movements list */}
      {movQuery.isLoading ? (
        <div className="space-y-2">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-14 animate-pulse rounded-md border bg-muted/40" />
          ))}
        </div>
      ) : movQuery.isError ? (
        <Card>
          <CardContent className="flex items-center justify-between p-4 text-sm text-destructive">
            <span>
              {movQuery.error instanceof Error ? movQuery.error.message : t('common.loadError')}
            </span>
            <Button type="button" variant="outline" size="sm" onClick={() => void movQuery.refetch()}>
              <RefreshCw className="h-3.5 w-3.5" />
              {t('common.retry')}
            </Button>
          </CardContent>
        </Card>
      ) : filtered.length === 0 ? (
        <Card>
          <CardContent className="p-6 text-center text-sm text-muted-foreground">
            {t('inventory.noMovements')}
          </CardContent>
        </Card>
      ) : (
        <Card>
          <div className="divide-y">
            {filtered.map((m) => {
              const item = itemById.get(m.item_id);
              const officeRow = !isSupervisor ? (m as OfficeMovementRow) : null;
              const isFromPurchase = Boolean(officeRow?.expense_id);
              return (
                <div
                  key={m.id}
                  className="flex flex-wrap items-center justify-between gap-2 p-3 text-sm"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs text-muted-foreground tabular-nums">
                        {formatDate(m.move_date)}
                      </span>
                      <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium">
                        {t(STOCK_MOVE_TYPE_KEY[m.move_type])}
                      </span>
                      <Link
                        to={`/inventory/items/${m.item_id}`}
                        className="font-medium text-primary hover:underline"
                      >
                        {officeRow?.items?.name_en ?? item?.name_en ?? '—'}
                      </Link>
                      {officeRow?.events && (
                        <Link
                          to={`/orders/${officeRow.events.id}`}
                          className="text-xs text-muted-foreground hover:underline"
                        >
                          · {officeRow.events.title || `#${officeRow.events.bill_no}`}
                        </Link>
                      )}
                    </div>
                    {m.note && <p className="text-xs text-muted-foreground">{m.note}</p>}
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="text-right tabular-nums">
                      <span className="font-semibold">
                        {m.qty} {officeRow?.items?.unit ?? item?.unit ?? ''}
                      </span>
                      {!isSupervisor &&
                        officeRow?.unit_cost_paise !== null &&
                        officeRow?.unit_cost_paise !== undefined && (
                          <p className="text-xs text-muted-foreground">
                            {formatINR(officeRow.unit_cost_paise)} / {officeRow.items?.unit ?? item?.unit ?? ''}
                          </p>
                        )}
                    </div>
                    {canAdjustOrDelete && !isFromPurchase && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-destructive"
                        onClick={() => setDeletingId(m.id)}
                        aria-label={t('common.delete')}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {/* Multi-item Issue dialog */}
      <FormDialog
        open={issueOpen}
        onOpenChange={setIssueOpen}
        title={t('inventory.issueStock')}
        className="md:max-w-xl"
      >
        <form onSubmit={(e) => void handleSaveIssue(e)} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium">{t('inventory.issueEventOptional')}</label>
              <select
                value={issueEventId}
                onChange={(e) => setIssueEventId(e.target.value)}
                className="h-10 w-full rounded-md border border-input bg-background px-2.5 text-sm"
              >
                <option value="">{t('inventory.generalKitchenUse')}</option>
                {events.map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    {formatDate(ev.event_date)} — {ev.title || `#${ev.bill_no}`}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">{t('common.date')}</label>
              <Input
                type="date"
                value={issueDate}
                onChange={(e) => setIssueDate(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="space-y-2">
            {issueLines.map((ln, idx) => {
              const item = itemById.get(ln.item_id);
              const bal = balanceByItem.get(ln.item_id) ?? 0;
              const qtyNum = Number(ln.qty);
              const overBalance = Number.isFinite(qtyNum) && qtyNum > bal;
              const noPrice = !isSupervisor && (avgCostByItem.get(ln.item_id) ?? 0) === 0;

              return (
                <div key={idx} className="space-y-1 rounded-md border p-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={ln.item_id}
                      onChange={(e) =>
                        setIssueLines((p) =>
                          p.map((r, i) => (i === idx ? { ...r, item_id: e.target.value } : r)),
                        )
                      }
                      className="h-9 flex-1 rounded-md border border-input bg-background px-2.5 text-sm"
                    >
                      {items
                        .filter((i) => i.active)
                        .map((it) => (
                          <option key={it.id} value={it.id}>
                            {it.name_en} ({balanceByItem.get(it.id) ?? 0} {it.unit})
                          </option>
                        ))}
                    </select>
                    <Input
                      type="number"
                      step="any"
                      min="0.001"
                      placeholder={item?.unit ?? ''}
                      value={ln.qty}
                      onChange={(e) =>
                        setIssueLines((p) =>
                          p.map((r, i) => (i === idx ? { ...r, qty: e.target.value } : r)),
                        )
                      }
                      className="h-9 w-28"
                      required
                    />
                    {issueLines.length > 1 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-destructive"
                        onClick={() => setIssueLines((p) => p.filter((_, i) => i !== idx))}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                  {overBalance && (
                    <p className="flex items-center gap-1 text-xs text-amber-700">
                      <AlertTriangle className="h-3 w-3" />
                      {t('inventory.exceedsBalanceWarning', { balance: bal, unit: item?.unit ?? '' })}
                    </p>
                  )}
                  {noPrice && (
                    <p className="text-xs text-muted-foreground">{t('inventory.noPriceYet')}</p>
                  )}
                </div>
              );
            })}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                const active = items.filter((i) => i.active);
                if (active[0]) setIssueLines((p) => [...p, { item_id: active[0].id, qty: '' }]);
              }}
            >
              <Plus className="h-4 w-4" />
              {t('common.add')}
            </Button>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium">{t('common.note')}</label>
            <Input value={issueNote} onChange={(e) => setIssueNote(e.target.value)} />
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setIssueOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" disabled={createMovements.isPending}>
              {t('common.save')}
            </Button>
          </div>
        </form>
      </FormDialog>

      {/* Single Return / Wastage / Adjustment dialog */}
      <FormDialog
        open={Boolean(singleType)}
        onOpenChange={(open) => {
          if (!open) setSingleType(null);
        }}
        title={singleType ? t(STOCK_MOVE_TYPE_KEY[singleType]) : ''}
      >
        <form onSubmit={(e) => void handleSaveSingle(e)} className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium">{t('inventory.item')}</label>
            <select
              value={sItemId}
              onChange={(e) => setSItemId(e.target.value)}
              className="h-10 w-full rounded-md border border-input bg-background px-2.5 text-sm"
            >
              {items
                .filter((i) => i.active)
                .map((it) => (
                  <option key={it.id} value={it.id}>
                    {it.name_en} ({it.unit})
                  </option>
                ))}
            </select>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium">
                {t('orders.qty')} ({itemById.get(sItemId)?.unit ?? ''})
              </label>
              <Input
                type="number"
                step="any"
                min={singleType === 'adjustment' ? undefined : '0.001'}
                value={sQty}
                onChange={(e) => setSQty(e.target.value)}
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">{t('common.date')}</label>
              <Input
                type="date"
                value={sDate}
                onChange={(e) => setSDate(e.target.value)}
                required
              />
            </div>
          </div>

          {singleType !== 'adjustment' && (
            <div>
              <label className="mb-1 block text-sm font-medium">{t('inventory.issueEventOptional')}</label>
              <select
                value={sEventId}
                onChange={(e) => setSEventId(e.target.value)}
                className="h-10 w-full rounded-md border border-input bg-background px-2.5 text-sm"
              >
                <option value="">{t('common.none')}</option>
                {events.map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    {formatDate(ev.event_date)} — {ev.title || `#${ev.bill_no}`}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="mb-1 block text-sm font-medium">
              {t('common.note')}
              {singleType === 'adjustment' ? ' *' : ''}
            </label>
            <Input
              value={sNote}
              onChange={(e) => setSNote(e.target.value)}
              required={singleType === 'adjustment'}
            />
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setSingleType(null)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" disabled={createMovements.isPending}>
              {t('common.save')}
            </Button>
          </div>
        </form>
      </FormDialog>

      <ConfirmDialog
        open={Boolean(deletingId)}
        onOpenChange={(open) => {
          if (!open) setDeletingId(null);
        }}
        title={t('inventory.deleteMoveTitle')}
        description={t('inventory.deleteMoveDesc')}
        loading={softDelete.isPending}
        onConfirm={() => {
          if (!deletingId) return;
          void softDelete.mutateAsync(deletingId).then(() => setDeletingId(null));
        }}
      />
    </div>
  );
}
