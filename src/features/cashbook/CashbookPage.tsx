import { useMemo, useState } from 'react';
import {
  ArrowRightLeft,
  Download,
  Pencil,
  Plus,
  Printer,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Combobox } from '@/components/common/Combobox';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { FormDialog } from '@/components/common/FormDialog';
import { MoneyInput } from '@/components/common/MoneyInput';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/features/auth/useAuth';
import { useOfficeDashboard } from '@/features/dashboard/useDashboard';
import { exportRowsToExcel } from '@/features/reports/exportExcel';
import {
  getPresetDateRange,
  paiseToRupeesNumber,
  parseIsoDate,
  type DatePreset,
  type DateRange,
} from '@/features/reports/reportUtils';
import { formatDate } from '@/lib/format';
import {
  CASH_ACCOUNT_KEY,
  CASH_SOURCE_KEY,
  PAY_MODE_KEY,
  REPORT_PRESET_KEY,
} from '@/lib/i18nKeys';
import { formatINR } from '@/lib/money';
import { cn } from '@/lib/utils';
import type { CashBookRow, CashEntry, PayMode } from '@/types/database';
import { buildCashbookLedger } from './cashbookUtils';
import {
  useCashbookRange,
  useCreateCashEntries,
  useManualCashEntries,
  useSoftDeleteCashEntry,
  useUpdateCashEntry,
} from './useCashbook';

const PRESETS: DatePreset[] = [
  'this_month',
  'last_month',
  'last_30_days',
  'this_fy',
  'last_fy',
  'custom',
];

type AccountFilter = 'all' | 'cash' | 'bank';
type SourceFilter = 'all' | 'client_payment' | 'expense' | 'vendor_payment' | 'staff' | 'manual';

const CATEGORY_SUGGESTIONS = [
  'Owner drawing',
  'Capital added',
  'Bank deposit',
  'Bank withdrawal',
  'Other',
];

function getSourceLink(row: CashBookRow): string | null {
  switch (row.source) {
    case 'client_payment':
      return `/orders/${row.ref_id}`;
    case 'expense':
      return `/expenses/${row.ref_id}/edit`;
    case 'vendor_payment':
      return '/vendors';
    case 'staff_advance':
    case 'staff_payout':
      return '/staff';
    case 'manual':
      return null;
  }
}

export function CashbookPage() {
  const { t } = useTranslation();
  const role = useAuth((s) => s.profile?.role);
  const canEditManual = role === 'owner' || role === 'accountant';

  const [preset, setPreset] = useState<DatePreset>('this_month');
  const [range, setRange] = useState<DateRange>(() => getPresetDateRange('this_month'));
  const [accountFilter, setAccountFilter] = useState<AccountFilter>('all');
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>('all');

  const cashQuery = useCashbookRange(range);
  const { data: manualEntries = [] } = useManualCashEntries();
  const duesQuery = useOfficeDashboard(new Date().toISOString().slice(0, 7), true);

  const createEntries = useCreateCashEntries();
  const updateEntry = useUpdateCashEntry();
  const softDeleteEntry = useSoftDeleteCashEntry();

  const manualById = useMemo(() => {
    const map = new Map<string, CashEntry>();
    for (const m of manualEntries) map.set(m.id, m);
    return map;
  }, [manualEntries]);

  const handlePresetChange = (next: DatePreset) => {
    setPreset(next);
    if (next !== 'custom') setRange(getPresetDateRange(next));
  };

  const opening = cashQuery.data?.opening ?? { cash_paise: 0, bank_paise: 0 };
  const allEntries = cashQuery.data?.entries ?? [];

  const cashSummary = useMemo(
    () =>
      buildCashbookLedger(
        allEntries.filter((e) => e.account === 'cash'),
        opening.cash_paise,
      ),
    [allEntries, opening.cash_paise],
  );
  const bankSummary = useMemo(
    () =>
      buildCashbookLedger(
        allEntries.filter((e) => e.account === 'bank'),
        opening.bank_paise,
      ),
    [allEntries, opening.bank_paise],
  );
  const totalSummary = useMemo(
    () =>
      buildCashbookLedger(
        allEntries,
        opening.cash_paise + opening.bank_paise,
      ),
    [allEntries, opening.cash_paise, opening.bank_paise],
  );

  const activeAccountSummary =
    accountFilter === 'cash'
      ? cashSummary
      : accountFilter === 'bank'
        ? bankSummary
        : totalSummary;

  const displayedRows = useMemo(() => {
    if (sourceFilter === 'all') return activeAccountSummary.rows;
    return activeAccountSummary.rows.filter(({ row }) => {
      if (sourceFilter === 'staff') {
        return row.source === 'staff_advance' || row.source === 'staff_payout';
      }
      return row.source === sourceFilter;
    });
  }, [activeAccountSummary.rows, sourceFilter]);

  // Manual entry dialog
  const [dialogOpen, setDialogOpen] = useState(false);
  const [depositMode, setDepositMode] = useState(false);
  const [editing, setEditing] = useState<CashEntry | null>(null);
  const [entryDate, setEntryDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [direction, setDirection] = useState<'in' | 'out'>('out');
  const [mode, setMode] = useState<PayMode>('cash');
  const [amount, setAmount] = useState<number | null>(null);
  const [category, setCategory] = useState('Other');
  const [note, setNote] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const openAddManual = (isDeposit = false) => {
    setEditing(null);
    setDepositMode(isDeposit);
    setEntryDate(new Date().toISOString().slice(0, 10));
    setDirection('out');
    setMode('cash');
    setAmount(null);
    setCategory(isDeposit ? 'Bank deposit' : 'Owner drawing');
    setNote('');
    setDialogOpen(true);
  };

  const openEditManual = (entry: CashEntry) => {
    setEditing(entry);
    setDepositMode(false);
    setEntryDate(entry.entry_date);
    setDirection(entry.direction);
    setMode(entry.mode);
    setAmount(entry.amount_paise);
    setCategory(entry.category ?? 'Other');
    setNote(entry.note ?? '');
    setDialogOpen(true);
  };

  const handleSaveManual = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!amount || amount <= 0) return;

    if (depositMode) {
      await createEntries.mutateAsync([
        {
          entry_date: entryDate,
          direction: 'out',
          mode: 'cash',
          amount_paise: amount,
          category: 'Bank deposit',
          note: note.trim() || null,
        },
        {
          entry_date: entryDate,
          direction: 'in',
          mode: 'online',
          amount_paise: amount,
          category: 'Bank deposit',
          note: note.trim() || null,
        },
      ]);
    } else if (editing) {
      await updateEntry.mutateAsync({
        id: editing.id,
        entry_date: entryDate,
        direction,
        mode,
        amount_paise: amount,
        category: category.trim() || null,
        note: note.trim() || null,
      });
    } else {
      await createEntries.mutateAsync({
        entry_date: entryDate,
        direction,
        mode,
        amount_paise: amount,
        category: category.trim() || null,
        note: note.trim() || null,
      });
    }
    setDialogOpen(false);
  };

  const handleExportExcel = () => {
    exportRowsToExcel(
      `cashbook-${accountFilter}-${range.from}-to-${range.to}.xlsx`,
      'Cash Book',
      displayedRows.map(({ row, runningBalancePaise }) => ({
        Date: parseIsoDate(row.entry_date),
        Description: row.label,
        Source: t(CASH_SOURCE_KEY[row.source]),
        Mode: t(PAY_MODE_KEY[row.mode]),
        'Money In (INR)': row.direction === 'in' ? paiseToRupeesNumber(row.amount_paise) : 0,
        'Money Out (INR)': row.direction === 'out' ? paiseToRupeesNumber(row.amount_paise) : 0,
        'Running Balance (INR)':
          sourceFilter === 'all' ? paiseToRupeesNumber(runningBalancePaise) : null,
        Note: row.note ?? '',
      })),
    );
  };

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold tracking-tight">{t('cashbook.title')}</h1>
        <div className="no-print flex flex-wrap gap-2">
          {canEditManual && (
            <>
              <Button type="button" size="sm" onClick={() => openAddManual(false)}>
                <Plus className="h-4 w-4" />
                {t('cashbook.addManual')}
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={() => openAddManual(true)}>
                <ArrowRightLeft className="h-4 w-4" />
                {t('cashbook.cashToBank')}
              </Button>
            </>
          )}
          <Button type="button" variant="outline" size="sm" onClick={handleExportExcel}>
            <Download className="h-4 w-4" />
            {t('reports.exportExcel')}
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={() => window.print()}>
            <Printer className="h-4 w-4" />
            {t('reports.printPdf')}
          </Button>
        </div>
      </div>

      {/* Dues strip */}
      <Card className="no-print bg-muted/20">
        <CardContent className="flex flex-wrap items-center justify-between gap-3 p-3 text-sm">
          <div className="flex flex-wrap items-center gap-4">
            <Link to="/orders" className="hover:underline">
              <span className="text-xs text-muted-foreground">{t('dashboard.clientDues')}: </span>
              <span className="font-semibold text-amber-700 tabular-nums">
                {formatINR(duesQuery.data?.clientDuesPaise ?? 0)}
              </span>
            </Link>
            <Link to="/vendors" className="hover:underline">
              <span className="text-xs text-muted-foreground">{t('dashboard.vendorPayable')}: </span>
              <span className="font-semibold text-amber-700 tabular-nums">
                {formatINR(duesQuery.data?.vendorPayablePaise ?? 0)}
              </span>
            </Link>
            <Link to="/staff" className="hover:underline">
              <span className="text-xs text-muted-foreground">{t('dashboard.staffDues')}: </span>
              <span className="font-semibold text-amber-700 tabular-nums">
                {formatINR(duesQuery.data?.staffDuesPaise ?? 0)}
              </span>
            </Link>
          </div>
          <span className="text-xs text-muted-foreground">{t('cashbook.duesNote')}</span>
        </CardContent>
      </Card>

      {/* Date range presets */}
      <Card className="no-print">
        <CardContent className="flex flex-wrap items-center gap-2 p-3">
          <div className="flex flex-wrap gap-1.5">
            {PRESETS.map((p) => (
              <Button
                key={p}
                type="button"
                size="sm"
                variant={preset === p ? 'default' : 'outline'}
                onClick={() => handlePresetChange(p)}
              >
                {t(REPORT_PRESET_KEY[p])}
              </Button>
            ))}
          </div>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <Input
              type="date"
              aria-label={t('common.fromDate')}
              value={range.from}
              onChange={(e) => {
                setPreset('custom');
                setRange((r) => ({ ...r, from: e.target.value }));
              }}
              className="h-9 w-auto text-sm"
            />
            <span className="text-xs text-muted-foreground">–</span>
            <Input
              type="date"
              aria-label={t('common.toDate')}
              value={range.to}
              onChange={(e) => {
                setPreset('custom');
                setRange((r) => ({ ...r, to: e.target.value }));
              }}
              className="h-9 w-auto text-sm"
            />
          </div>
        </CardContent>
      </Card>

      {/* Summary cards: Cash, Bank, Total */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {(
          [
            ['cash', t('cashbook.accounts.cash'), cashSummary],
            ['bank', t('cashbook.accounts.bank'), bankSummary],
            ['total', t('common.total'), totalSummary],
          ] as const
        ).map(([key, label, s]) => (
          <Card key={key} className={cn(key === 'total' && 'border-primary/40 bg-primary/5')}>
            <CardContent className="space-y-1.5 p-4 text-sm">
              <div className="flex items-center justify-between">
                <span className="font-semibold">{label}</span>
                <span className="text-base font-bold tabular-nums">
                  {formatINR(s.closingPaise)}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-xs text-muted-foreground">
                <div>
                  <p>{t('cashbook.opening')}</p>
                  <p className="font-medium text-foreground tabular-nums">
                    {formatINR(s.openingPaise)}
                  </p>
                </div>
                <div>
                  <p>{t('cashbook.moneyIn')}</p>
                  <p className="font-medium text-emerald-700 tabular-nums">
                    +{formatINR(s.totalInPaise)}
                  </p>
                </div>
                <div>
                  <p>{t('cashbook.moneyOut')}</p>
                  <p className="font-medium text-rose-700 tabular-nums">
                    −{formatINR(s.totalOutPaise)}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Account & source filters */}
      <div className="no-print flex flex-wrap items-center gap-2">
        {(['all', 'cash', 'bank'] as const).map((acc) => (
          <Button
            key={acc}
            type="button"
            size="sm"
            variant={accountFilter === acc ? 'default' : 'outline'}
            onClick={() => setAccountFilter(acc)}
          >
            {t(CASH_ACCOUNT_KEY[acc])}
          </Button>
        ))}
        <select
          aria-label={t('cashbook.sourceFilter')}
          value={sourceFilter}
          onChange={(e) => setSourceFilter(e.target.value as SourceFilter)}
          className="ml-auto h-9 rounded-md border border-input bg-background px-2.5 text-sm"
        >
          <option value="all">{t('cashbook.allSources')}</option>
          <option value="client_payment">{t('cashbook.sources.client_payment')}</option>
          <option value="expense">{t('cashbook.sources.expense')}</option>
          <option value="vendor_payment">{t('cashbook.sources.vendor_payment')}</option>
          <option value="staff">{t('nav.staff')}</option>
          <option value="manual">{t('cashbook.sources.manual')}</option>
        </select>
      </div>

      {/* Ledger table / mobile cards */}
      {cashQuery.isLoading ? (
        <div className="space-y-2">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-14 animate-pulse rounded-md border bg-muted/40" />
          ))}
        </div>
      ) : cashQuery.isError ? (
        <Card>
          <CardContent className="flex items-center justify-between p-4 text-sm text-destructive">
            <span>
              {cashQuery.error instanceof Error ? cashQuery.error.message : t('common.loadError')}
            </span>
            <Button type="button" variant="outline" size="sm" onClick={() => void cashQuery.refetch()}>
              <RefreshCw className="h-3.5 w-3.5" />
              {t('common.retry')}
            </Button>
          </CardContent>
        </Card>
      ) : displayedRows.length === 0 ? (
        <Card>
          <CardContent className="p-6 text-center text-sm text-muted-foreground">
            {t('cashbook.empty')}
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Desktop table */}
          <Card className="hidden md:block">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b bg-muted/40 text-left text-xs text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2.5">{t('common.date')}</th>
                    <th className="px-3 py-2.5">{t('cashbook.description')}</th>
                    <th className="px-3 py-2.5">{t('payments.mode')}</th>
                    <th className="px-3 py-2.5 text-right">{t('cashbook.moneyIn')}</th>
                    <th className="px-3 py-2.5 text-right">{t('cashbook.moneyOut')}</th>
                    <th className="px-3 py-2.5 text-right">{t('cashbook.runningBalance')}</th>
                    <th className="no-print px-3 py-2.5 text-right" />
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {displayedRows.map(({ row, runningBalancePaise, isLastOfDay }, idx) => {
                    const link = getSourceLink(row);
                    const manualEntry = row.source === 'manual' ? manualById.get(row.ref_id) : undefined;
                    return (
                      <tr
                        key={`${row.source}-${row.ref_id}-${idx}`}
                        className={cn('hover:bg-muted/30', isLastOfDay && sourceFilter === 'all' && 'border-b-2')}
                      >
                        <td className="px-3 py-2 whitespace-nowrap tabular-nums">
                          {formatDate(row.entry_date)}
                        </td>
                        <td className="px-3 py-2">
                          <div className="flex flex-wrap items-center gap-2">
                            {link ? (
                              <Link to={link} className="font-medium text-primary hover:underline">
                                {row.label}
                              </Link>
                            ) : (
                              <span className="font-medium">{row.label}</span>
                            )}
                            <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">
                              {t(CASH_SOURCE_KEY[row.source])}
                            </span>
                          </div>
                          {row.note && (
                            <p className="text-xs text-muted-foreground">{row.note}</p>
                          )}
                        </td>
                        <td className="px-3 py-2">{t(PAY_MODE_KEY[row.mode])}</td>
                        <td className="px-3 py-2 text-right font-medium text-emerald-700 tabular-nums">
                          {row.direction === 'in' ? formatINR(row.amount_paise) : '—'}
                        </td>
                        <td className="px-3 py-2 text-right font-medium text-rose-700 tabular-nums">
                          {row.direction === 'out' ? formatINR(row.amount_paise) : '—'}
                        </td>
                        <td className="px-3 py-2 text-right font-semibold tabular-nums">
                          {sourceFilter === 'all' ? (
                            <div>
                              <span>{formatINR(runningBalancePaise)}</span>
                              {isLastOfDay && (
                                <p className="text-[11px] font-normal text-muted-foreground">
                                  {t('cashbook.dailyClosing')}
                                </p>
                              )}
                            </div>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td className="no-print px-3 py-2 text-right">
                          {canEditManual && manualEntry && (
                            <div className="inline-flex gap-1">
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7"
                                onClick={() => openEditManual(manualEntry)}
                                aria-label={t('common.edit')}
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7 text-destructive"
                                onClick={() => setDeletingId(manualEntry.id)}
                                aria-label={t('common.delete')}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>

          {/* Mobile cards (375px) */}
          <div className="space-y-2 md:hidden">
            {displayedRows.map(({ row, runningBalancePaise, isLastOfDay }, idx) => {
              const link = getSourceLink(row);
              const manualEntry = row.source === 'manual' ? manualById.get(row.ref_id) : undefined;
              return (
                <Card key={`${row.source}-${row.ref_id}-${idx}`}>
                  <CardContent className="space-y-1.5 p-3 text-sm">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs text-muted-foreground tabular-nums">
                          {formatDate(row.entry_date)} · {t(PAY_MODE_KEY[row.mode])}
                        </p>
                        {link ? (
                          <Link to={link} className="font-medium text-primary hover:underline">
                            {row.label}
                          </Link>
                        ) : (
                          <p className="font-medium">{row.label}</p>
                        )}
                      </div>
                      <span
                        className={cn(
                          'shrink-0 font-semibold tabular-nums',
                          row.direction === 'in' ? 'text-emerald-700' : 'text-rose-700',
                        )}
                      >
                        {row.direction === 'in' ? '+' : '−'}
                        {formatINR(row.amount_paise)}
                      </span>
                    </div>
                    {row.note && <p className="text-xs text-muted-foreground">{row.note}</p>}
                    <div className="flex items-center justify-between pt-1 text-xs text-muted-foreground">
                      <span className="rounded-full bg-muted px-2 py-0.5">
                        {t(CASH_SOURCE_KEY[row.source])}
                      </span>
                      {sourceFilter === 'all' && (
                        <span className="font-medium text-foreground tabular-nums">
                          {isLastOfDay ? `${t('cashbook.dailyClosing')}: ` : ''}
                          {formatINR(runningBalancePaise)}
                        </span>
                      )}
                    </div>
                    {canEditManual && manualEntry && (
                      <div className="flex justify-end gap-2 pt-1">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => openEditManual(manualEntry)}
                        >
                          {t('common.edit')}
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="text-destructive"
                          onClick={() => setDeletingId(manualEntry.id)}
                        >
                          {t('common.delete')}
                        </Button>
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </>
      )}

      {/* Manual entry / cash-to-bank dialog */}
      <FormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        title={
          depositMode
            ? t('cashbook.cashToBank')
            : editing
              ? t('cashbook.editManual')
              : t('cashbook.addManual')
        }
      >
        <form onSubmit={(e) => void handleSaveManual(e)} className="space-y-4">
          {!depositMode && (
            <div className="flex gap-2">
              <Button
                type="button"
                variant={direction === 'in' ? 'default' : 'outline'}
                className="flex-1"
                onClick={() => setDirection('in')}
              >
                {t('cashbook.moneyIn')}
              </Button>
              <Button
                type="button"
                variant={direction === 'out' ? 'default' : 'outline'}
                className="flex-1"
                onClick={() => setDirection('out')}
              >
                {t('cashbook.moneyOut')}
              </Button>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium">{t('common.date')}</label>
              <Input
                type="date"
                value={entryDate}
                onChange={(e) => setEntryDate(e.target.value)}
                required
              />
            </div>
            {!depositMode && (
              <div>
                <label className="mb-1 block text-sm font-medium">{t('payments.mode')}</label>
                <select
                  value={mode}
                  onChange={(e) => setMode(e.target.value as PayMode)}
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
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium">{t('common.amount')}</label>
            <MoneyInput value={amount} onChange={setAmount} />
          </div>

          {!depositMode && (
            <div>
              <label className="mb-1 block text-sm font-medium">{t('cashbook.category')}</label>
              <Combobox
                options={CATEGORY_SUGGESTIONS.map((c) => ({ value: c, label: c }))}
                value={category}
                onChange={setCategory}
                allowCustom
                clearable
              />
            </div>
          )}

          <div>
            <label className="mb-1 block text-sm font-medium">{t('common.note')}</label>
            <Input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={t('staff.ledger.notePlaceholder')}
            />
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button
              type="submit"
              disabled={
                !amount ||
                amount <= 0 ||
                createEntries.isPending ||
                updateEntry.isPending
              }
            >
              {t('common.save')}
            </Button>
          </div>
        </form>
      </FormDialog>

      {/* Soft delete confirm */}
      <ConfirmDialog
        open={Boolean(deletingId)}
        onOpenChange={(open) => {
          if (!open) setDeletingId(null);
        }}
        title={t('cashbook.deleteTitle')}
        description={t('cashbook.deleteDesc')}
        loading={softDeleteEntry.isPending}
        onConfirm={() => {
          if (!deletingId) return;
          void softDeleteEntry.mutateAsync(deletingId).then(() => setDeletingId(null));
        }}
      />
    </div>
  );
}
