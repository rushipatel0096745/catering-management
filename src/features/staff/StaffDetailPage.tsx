import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Plus,
  RotateCcw,
  Split,
  Trash2,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { FormDialog } from '@/components/common/FormDialog';
import { MoneyInput } from '@/components/common/MoneyInput';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/features/auth/useAuth';
import { formatDate } from '@/lib/format';
import { LEDGER_ADD_TITLE_KEY, LEDGER_TYPE_KEY, PAY_MODE_KEY } from '@/lib/i18nKeys';
import { formatINR } from '@/lib/money';
import { cn } from '@/lib/utils';
import type { LedgerType, PayMode, Staff, StaffLedger } from '@/types/database';
import { calculatePayoutPaise, validateSettlement } from './settlement';
import { useAttendanceEvents } from './useAttendance';
import { useStaffList } from './useStaff';
import {
  useCreateLedgerEntries,
  useRecoverPartialAdvance,
  useSettleLedgerRows,
  useSoftDeleteLedgerEntry,
  useStaffBalances,
  useStaffLedgerByStaff,
  useUndoSettlement,
  type StaffLedgerWithEvent,
} from './useStaffLedger';

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function StaffDetailPage() {
  const { t } = useTranslation();
  const { id } = useParams<{ id: string }>();
  const role = useAuth((s) => s.profile?.role);
  const canUndoSettlement = role === 'owner' || role === 'manager';

  const { data: staffList = [] } = useStaffList(false);
  const staff = useMemo(
    () => staffList.find((s): s is Staff => s.id === id && 'default_rate_paise' in s),
    [staffList, id],
  );

  const { data: balances = [] } = useStaffBalances(true);
  const balance = useMemo(
    () => balances.find((b) => b.staff_id === id),
    [balances, id],
  );

  const { data: ledger = [], isLoading, isError, error, refetch } =
    useStaffLedgerByStaff(id);
  const { data: events = [] } = useAttendanceEvents(false);

  const createEntries = useCreateLedgerEntries();
  const softDeleteEntry = useSoftDeleteLedgerEntry();
  const settleRows = useSettleLedgerRows();
  const recoverPartial = useRecoverPartialAdvance();
  const undoSettlement = useUndoSettlement();

  // Filters
  const [typeFilter, setTypeFilter] = useState<'all' | LedgerType>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'open' | 'settled'>('all');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const openRows = useMemo(() => ledger.filter((r) => !r.is_paid), [ledger]);

  const filtered = useMemo(() => {
    return ledger.filter((r) => {
      if (typeFilter !== 'all' && r.entry_type !== typeFilter) return false;
      if (statusFilter === 'open' && r.is_paid) return false;
      if (statusFilter === 'settled' && !r.is_paid) return false;
      if (fromDate && r.entry_date < fromDate) return false;
      if (toDate && r.entry_date > toDate) return false;
      return true;
    });
  }, [ledger, typeFilter, statusFilter, fromDate, toDate]);

  const filteredOpen = useMemo(() => filtered.filter((r) => !r.is_paid), [filtered]);
  const settledGroups = useMemo(() => {
    const groups = new Map<
      string,
      { key: string; settlementId: string | null; paidOn: string | null; rows: StaffLedgerWithEvent[] }
    >();
    for (const row of filtered) {
      if (!row.is_paid) continue;
      const key = row.settlement_id ?? `date-${row.paid_on ?? 'unknown'}`;
      const existing = groups.get(key);
      if (existing) {
        existing.rows.push(row);
      } else {
        groups.set(key, {
          key,
          settlementId: row.settlement_id,
          paidOn: row.paid_on,
          rows: [row],
        });
      }
    }
    return Array.from(groups.values());
  }, [filtered]);

  // Add entry dialog
  const [addType, setAddType] = useState<LedgerType | null>(null);
  const [entryAmount, setEntryAmount] = useState<number | null>(null);
  const [adjSign, setAdjSign] = useState<1 | -1>(1);
  const [entryDate, setEntryDate] = useState(todayIso);
  const [entryCashMode, setEntryCashMode] = useState<PayMode>('cash');
  const [entryEventId, setEntryEventId] = useState('');
  const [entryNote, setEntryNote] = useState('');

  const openAddDialog = (type: LedgerType) => {
    setAddType(type);
    setEntryAmount(null);
    setAdjSign(1);
    setEntryDate(todayIso());
    setEntryCashMode('cash');
    setEntryEventId('');
    setEntryNote('');
  };

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id || !addType || !entryAmount || entryAmount <= 0) return;
    if (addType === 'adjustment' && !entryNote.trim()) return;

    const signedAmount =
      addType === 'adjustment' ? entryAmount * adjSign : entryAmount;

    await createEntries.mutateAsync({
      staff_id: id,
      entry_type: addType,
      amount_paise: signedAmount,
      entry_date: entryDate,
      cash_mode: addType === 'advance' ? entryCashMode : 'cash',
      event_id: addType === 'earning' && entryEventId ? entryEventId : null,
      note: entryNote.trim() || null,
      is_paid: false,
    });
    setAddType(null);
  };

  // Settle dialog
  const [settleOpen, setSettleOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [settleDate, setSettleDate] = useState(todayIso);
  const [settleMode, setSettleMode] = useState<PayMode>('cash');

  const openSettleDialog = () => {
    setSelectedIds(new Set(openRows.map((r) => r.id)));
    setSettleDate(todayIso());
    setSettleMode('cash');
    setSettleOpen(true);
  };

  const toggleSettleId = (rowId: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(rowId)) next.delete(rowId);
      else next.add(rowId);
      return next;
    });
  };

  const tickedOpenRows = useMemo(
    () => openRows.filter((r) => selectedIds.has(r.id)),
    [openRows, selectedIds],
  );
  const settlementCheck = useMemo(
    () => validateSettlement(tickedOpenRows),
    [tickedOpenRows],
  );

  const handleConfirmSettle = async () => {
    if (!settlementCheck.ok) return;
    await settleRows.mutateAsync({
      ids: tickedOpenRows.map((r) => r.id),
      paidOn: settleDate,
      settledMode: settleMode,
    });
    setSettleOpen(false);
  };

  // Partial advance recovery dialog
  const [recoverRow, setRecoverRow] = useState<StaffLedger | null>(null);
  const [recoverAmount, setRecoverAmount] = useState<number | null>(null);
  const [recoverDate, setRecoverDate] = useState(todayIso);
  const [recoverNote, setRecoverNote] = useState('');

  const openRecoverDialog = (row: StaffLedger) => {
    setRecoverRow(row);
    setRecoverAmount(null);
    setRecoverDate(todayIso());
    setRecoverNote('');
  };

  const handleConfirmRecover = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !recoverRow ||
      !recoverAmount ||
      recoverAmount <= 0 ||
      recoverAmount >= recoverRow.amount_paise
    ) {
      return;
    }
    await recoverPartial.mutateAsync({
      row: recoverRow,
      recoverAmountPaise: recoverAmount,
      paidOn: recoverDate,
      remainderNote:
        recoverNote.trim() ||
        t('staff.ledger.partialRecoveryNote', {
          date: formatDate(recoverDate),
        }),
    });
    setRecoverRow(null);
  };

  // Undo settlement & soft delete confirms
  const [undoTarget, setUndoTarget] = useState<string | null>(null);
  const [deletingRow, setDeletingRow] = useState<StaffLedger | null>(null);

  const renderTypeBadge = (type: LedgerType) => {
    const styles: Record<LedgerType, string> = {
      earning: 'bg-emerald-100 text-emerald-800',
      advance: 'bg-amber-100 text-amber-800',
      deduction: 'bg-rose-100 text-rose-800',
      adjustment: 'bg-sky-100 text-sky-800',
    };
    return (
      <span
        className={cn(
          'inline-flex rounded-full px-2 py-0.5 text-xs font-medium',
          styles[type],
        )}
      >
        {t(LEDGER_TYPE_KEY[type])}
      </span>
    );
  };

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Button asChild variant="ghost" size="icon">
            <Link to="/staff" aria-label={t('common.back')}>
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">
              {staff?.name ?? balance?.name ?? t('nav.staffDetail')}
            </h1>
            {staff?.staff_type && (
              <p className="text-xs text-muted-foreground">
                {staff.staff_type}
                {staff.phone ? ` · ${staff.phone}` : ''}
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => openAddDialog('advance')}>
            <Plus className="h-3.5 w-3.5" />
            {t('staff.ledger.addAdvance')}
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={() => openAddDialog('deduction')}>
            <Plus className="h-3.5 w-3.5" />
            {t('staff.ledger.addDeduction')}
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={() => openAddDialog('adjustment')}>
            <Plus className="h-3.5 w-3.5" />
            {t('staff.ledger.addAdjustment')}
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={() => openAddDialog('earning')}>
            <Plus className="h-3.5 w-3.5" />
            {t('staff.ledger.addEarning')}
          </Button>
          {openRows.length > 0 && (
            <Button type="button" size="sm" onClick={openSettleDialog}>
              <CheckCircle2 className="h-3.5 w-3.5" />
              {t('staff.ledger.settle')}
            </Button>
          )}
        </div>
      </div>

      {/* Balance cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <Card>
          <CardContent className="p-3">
            <p className="text-xs text-muted-foreground">{t('staff.ledger.openEarnings')}</p>
            <p className="mt-1 text-lg font-semibold tabular-nums">
              {formatINR(balance?.unpaid_earnings_paise ?? 0)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3">
            <p className="text-xs text-muted-foreground">{t('staff.ledger.openAdvances')}</p>
            <p className="mt-1 text-lg font-semibold tabular-nums">
              {formatINR(balance?.advances_paise ?? 0)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3">
            <p className="text-xs text-muted-foreground">{t('staff.ledger.openDeductions')}</p>
            <p className="mt-1 text-lg font-semibold tabular-nums">
              {formatINR(balance?.deductions_paise ?? 0)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3">
            <p className="text-xs text-muted-foreground">{t('staff.ledger.openAdjustments')}</p>
            <p className="mt-1 text-lg font-semibold tabular-nums">
              {formatINR(balance?.adjustments_paise ?? 0)}
            </p>
          </CardContent>
        </Card>
        <Card className="col-span-2 border-primary/40 bg-primary/5 sm:col-span-1">
          <CardContent className="p-3">
            <p className="text-xs font-medium text-muted-foreground">{t('staff.netDue')}</p>
            <p
              className={cn(
                'mt-1 text-lg font-bold tabular-nums',
                (balance?.net_due_paise ?? 0) < 0 ? 'text-destructive' : '',
              )}
            >
              {formatINR(balance?.net_due_paise ?? 0)}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="flex flex-wrap items-center gap-2 p-3">
          <select
            aria-label={t('staff.ledger.filterType')}
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as 'all' | LedgerType)}
            className="h-9 rounded-md border border-input bg-background px-2.5 text-sm"
          >
            <option value="all">{t('staff.ledger.allTypes')}</option>
            <option value="earning">{t('staff.ledger.types.earning')}</option>
            <option value="advance">{t('staff.ledger.types.advance')}</option>
            <option value="deduction">{t('staff.ledger.types.deduction')}</option>
            <option value="adjustment">{t('staff.ledger.types.adjustment')}</option>
          </select>

          <select
            aria-label={t('common.status')}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | 'open' | 'settled')}
            className="h-9 rounded-md border border-input bg-background px-2.5 text-sm"
          >
            <option value="all">{t('staff.ledger.allStatuses')}</option>
            <option value="open">{t('staff.ledger.open')}</option>
            <option value="settled">{t('staff.ledger.settled')}</option>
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

      {/* Ledger content */}
      {isLoading ? (
        <div className="h-32 animate-pulse rounded-lg border bg-muted/40" />
      ) : isError ? (
        <Card>
          <CardContent className="flex items-center justify-between p-4 text-sm text-destructive">
            <span>{error instanceof Error ? error.message : t('common.loadError')}</span>
            <Button type="button" variant="outline" size="sm" onClick={() => void refetch()}>
              {t('common.retry')}
            </Button>
          </CardContent>
        </Card>
      ) : filtered.length === 0 ? (
        <Card>
          <CardContent className="p-6 text-center text-sm text-muted-foreground">
            {t('staff.ledger.empty')}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {/* Open entries */}
          {filteredOpen.length > 0 && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">
                  {t('staff.ledger.openEntries')} ({filteredOpen.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="divide-y p-0 px-4">
                {filteredOpen.map((row) => (
                  <div
                    key={row.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs text-muted-foreground tabular-nums">
                          {formatDate(row.entry_date)}
                        </span>
                        {renderTypeBadge(row.entry_type)}
                        {row.events && (
                          <Link
                            to={`/orders/${row.events.id}`}
                            className="text-xs font-medium text-primary hover:underline"
                          >
                            {row.events.title || `#${row.events.bill_no}`}
                          </Link>
                        )}
                      </div>
                      {row.note && (
                        <p className="text-xs text-muted-foreground">{row.note}</p>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="font-semibold tabular-nums">
                        {formatINR(row.amount_paise)}
                      </span>
                      {row.entry_type === 'advance' && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => openRecoverDialog(row)}
                        >
                          <Split className="h-3.5 w-3.5" />
                          {t('staff.ledger.recoverPart')}
                        </Button>
                      )}
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-destructive"
                        onClick={() => setDeletingRow(row)}
                        aria-label={t('common.delete')}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {/* Settled groups by settlement_id */}
          {settledGroups.map((group) => {
            const groupTotal = calculatePayoutPaise(group.rows);
            return (
              <Card key={group.key}>
                <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 space-y-0 bg-muted/30 py-3">
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <span className="font-semibold">
                      {t('staff.ledger.settledOn', {
                        date: formatDate(group.paidOn),
                      })}
                    </span>
                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-800 tabular-nums">
                      {formatINR(groupTotal)}
                    </span>
                  </div>
                  {canUndoSettlement && group.settlementId && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setUndoTarget(group.settlementId)}
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      {t('staff.ledger.undoSettlement')}
                    </Button>
                  )}
                </CardHeader>
                <CardContent className="divide-y p-0 px-4">
                  {group.rows.map((row) => (
                    <div
                      key={row.id}
                      className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs text-muted-foreground tabular-nums">
                            {formatDate(row.entry_date)}
                          </span>
                          {renderTypeBadge(row.entry_type)}
                          {row.events && (
                            <Link
                              to={`/orders/${row.events.id}`}
                              className="text-xs font-medium text-primary hover:underline"
                            >
                              {row.events.title || `#${row.events.bill_no}`}
                            </Link>
                          )}
                        </div>
                        {row.note && (
                          <p className="text-xs text-muted-foreground">{row.note}</p>
                        )}
                      </div>
                      <span className="font-medium tabular-nums">
                        {formatINR(row.amount_paise)}
                      </span>
                    </div>
                  ))}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Add ledger entry dialog */}
      <FormDialog
        open={Boolean(addType)}
        onOpenChange={(open) => {
          if (!open) setAddType(null);
        }}
        title={
          addType ? t(LEDGER_ADD_TITLE_KEY[addType]) : ''
        }
      >
        <form onSubmit={(e) => void handleAddSubmit(e)} className="space-y-4">
          {addType === 'adjustment' && (
            <div className="flex gap-2">
              <Button
                type="button"
                variant={adjSign === 1 ? 'default' : 'outline'}
                className="flex-1"
                onClick={() => setAdjSign(1)}
              >
                + {t('staff.ledger.adjustmentAdd')}
              </Button>
              <Button
                type="button"
                variant={adjSign === -1 ? 'destructive' : 'outline'}
                className="flex-1"
                onClick={() => setAdjSign(-1)}
              >
                - {t('staff.ledger.adjustmentSubtract')}
              </Button>
            </div>
          )}

          <div>
            <label className="mb-1 block text-sm font-medium">{t('common.amount')}</label>
            <MoneyInput value={entryAmount} onChange={setEntryAmount} />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium">{t('common.date')}</label>
            <Input
              type="date"
              value={entryDate}
              onChange={(e) => setEntryDate(e.target.value)}
              required
            />
          </div>

          {addType === 'advance' && (
            <div>
              <label className="mb-1 block text-sm font-medium">{t('payments.mode')}</label>
              <select
                value={entryCashMode}
                onChange={(e) => setEntryCashMode(e.target.value as PayMode)}
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                {(['cash', 'online', 'cheque'] as const).map((m) => (
                  <option key={m} value={m}>
                    {t(PAY_MODE_KEY[m])}
                  </option>
                ))}
              </select>
            </div>
          )}

          {addType === 'earning' && (
            <div>
              <label className="mb-1 block text-sm font-medium">
                {t('staff.ledger.eventOptional')}
              </label>
              <select
                value={entryEventId}
                onChange={(e) => setEntryEventId(e.target.value)}
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="">{t('common.none')}</option>
                {events.map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    {formatDate(ev.event_date)} — {ev.title || ev.event_type}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="mb-1 block text-sm font-medium">
              {t('common.note')}
              {addType === 'adjustment' ? ' *' : ''}
            </label>
            <Input
              value={entryNote}
              onChange={(e) => setEntryNote(e.target.value)}
              required={addType === 'adjustment'}
              placeholder={t('staff.ledger.notePlaceholder')}
            />
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setAddType(null)}>
              {t('common.cancel')}
            </Button>
            <Button
              type="submit"
              disabled={
                createEntries.isPending ||
                !entryAmount ||
                entryAmount <= 0 ||
                (addType === 'adjustment' && !entryNote.trim())
              }
            >
              {t('common.save')}
            </Button>
          </div>
        </form>
      </FormDialog>

      {/* Settle dialog */}
      <FormDialog
        open={settleOpen}
        onOpenChange={setSettleOpen}
        title={t('staff.ledger.settleTitle')}
        className="md:max-w-xl"
      >
        <div className="space-y-4">
          <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
            {openRows.map((row) => {
              const checked = selectedIds.has(row.id);
              return (
                <label
                  key={row.id}
                  className="flex cursor-pointer items-center justify-between gap-3 rounded-md border p-2.5 text-sm hover:bg-muted/30"
                >
                  <div className="flex items-center gap-2.5">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleSettleId(row.id)}
                      className="h-4 w-4 accent-primary"
                    />
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-muted-foreground">
                          {formatDate(row.entry_date)}
                        </span>
                        {renderTypeBadge(row.entry_type)}
                      </div>
                      {(row.events || row.note) && (
                        <p className="text-xs text-muted-foreground">
                          {row.events?.title ?? ''}
                          {row.events?.title && row.note ? ' · ' : ''}
                          {row.note ?? ''}
                        </p>
                      )}
                    </div>
                  </div>
                  <span className="font-semibold tabular-nums">
                    {row.entry_type === 'advance' || row.entry_type === 'deduction'
                      ? `−${formatINR(row.amount_paise)}`
                      : formatINR(row.amount_paise)}
                  </span>
                </label>
              );
            })}
          </div>

          <div className="flex items-center justify-between rounded-md bg-muted/50 px-3 py-2.5">
            <span className="text-sm font-medium">{t('staff.ledger.payoutAmount')}</span>
            <span
              className={cn(
                'text-lg font-bold tabular-nums',
                settlementCheck.payoutPaise < 0 ? 'text-destructive' : '',
              )}
            >
              {formatINR(settlementCheck.payoutPaise)}
            </span>
          </div>

          {!settlementCheck.ok && settlementCheck.reason === 'negative' && (
            <p className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive">
              {t('staff.ledger.negativeBlocked')}
            </p>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium">{t('staff.ledger.paidOn')}</label>
              <Input
                type="date"
                value={settleDate}
                onChange={(e) => setSettleDate(e.target.value)}
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">{t('payments.mode')}</label>
              <select
                value={settleMode}
                onChange={(e) => setSettleMode(e.target.value as PayMode)}
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                {(['cash', 'online', 'cheque'] as const).map((m) => (
                  <option key={m} value={m}>
                    {t(PAY_MODE_KEY[m])}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setSettleOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button
              type="button"
              disabled={!settlementCheck.ok || settleRows.isPending}
              onClick={() => void handleConfirmSettle()}
            >
              {settleRows.isPending ? t('common.saving') : t('staff.ledger.confirmSettle')}
            </Button>
          </div>
        </div>
      </FormDialog>

      {/* Partial advance recovery dialog */}
      <FormDialog
        open={Boolean(recoverRow)}
        onOpenChange={(open) => {
          if (!open) setRecoverRow(null);
        }}
        title={t('staff.ledger.recoverPartTitle')}
      >
        {recoverRow && (
          <form onSubmit={(e) => void handleConfirmRecover(e)} className="space-y-4">
            <p className="text-sm text-muted-foreground">
              {t('staff.ledger.advanceTotal', {
                amount: formatINR(recoverRow.amount_paise),
              })}
            </p>

            <div>
              <label className="mb-1 block text-sm font-medium">
                {t('staff.ledger.recoverAmount')}
              </label>
              <MoneyInput value={recoverAmount} onChange={setRecoverAmount} />
              {recoverAmount !== null && recoverAmount >= recoverRow.amount_paise && (
                <p className="mt-1 text-xs text-destructive">
                  {t('staff.ledger.recoverMustBeLess')}
                </p>
              )}
              {recoverAmount !== null &&
                recoverAmount > 0 &&
                recoverAmount < recoverRow.amount_paise && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    {t('staff.ledger.remainderPreview', {
                      amount: formatINR(recoverRow.amount_paise - recoverAmount),
                    })}
                  </p>
                )}
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">{t('staff.ledger.paidOn')}</label>
              <Input
                type="date"
                value={recoverDate}
                onChange={(e) => setRecoverDate(e.target.value)}
                required
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">{t('common.note')}</label>
              <Input
                value={recoverNote}
                onChange={(e) => setRecoverNote(e.target.value)}
                placeholder={t('staff.ledger.notePlaceholder')}
              />
            </div>

            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setRecoverRow(null)}>
                {t('common.cancel')}
              </Button>
              <Button
                type="submit"
                disabled={
                  recoverPartial.isPending ||
                  !recoverAmount ||
                  recoverAmount <= 0 ||
                  recoverAmount >= recoverRow.amount_paise
                }
              >
                {t('common.confirm')}
              </Button>
            </div>
          </form>
        )}
      </FormDialog>

      {/* Undo settlement confirm */}
      <ConfirmDialog
        open={Boolean(undoTarget)}
        onOpenChange={(open) => {
          if (!open) setUndoTarget(null);
        }}
        title={t('staff.ledger.undoTitle')}
        description={t('staff.ledger.undoDesc')}
        loading={undoSettlement.isPending}
        onConfirm={() => {
          if (!undoTarget) return;
          void undoSettlement.mutateAsync(undoTarget).then(() => setUndoTarget(null));
        }}
      />

      {/* Soft delete confirm */}
      <ConfirmDialog
        open={Boolean(deletingRow)}
        onOpenChange={(open) => {
          if (!open) setDeletingRow(null);
        }}
        title={t('staff.ledger.deleteTitle')}
        description={t('staff.ledger.deleteDesc', {
          amount: formatINR(deletingRow?.amount_paise),
        })}
        loading={softDeleteEntry.isPending}
        onConfirm={() => {
          if (!deletingRow) return;
          void softDeleteEntry.mutateAsync(deletingRow.id).then(() => setDeletingRow(null));
        }}
      />
    </div>
  );
}
