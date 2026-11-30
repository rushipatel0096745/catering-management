import { useMemo, useState } from 'react';
import {
  ArrowDownUp,
  Download,
  Printer,
  RefreshCw,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { formatDate } from '@/lib/format';
import {
  AGE_BUCKET_KEY,
  EVENT_STATUS_KEY,
  EXPENSE_GROUP_KEY,
  REPORT_PRESET_KEY,
  REPORT_TAB_KEY,
} from '@/lib/i18nKeys';
import { formatINR } from '@/lib/money';
import { cn } from '@/lib/utils';
import type { EventStatus } from '@/types/database';
import { exportRowsToExcel } from './exportExcel';
import {
  daysBetween,
  getAgeBucket,
  getPresetDateRange,
  paiseToRupeesNumber,
  parseIsoDate,
  toIsoDate,
  type AgeBucket,
  type DatePreset,
  type DateRange,
} from './reportUtils';
import {
  calcVariancePct,
  getVarianceBand,
} from '@/features/inventory/estimateUtils';
import {
  useDuesReport,
  useEventFinancialsReport,
  useExpenseTotalsReport,
  useIngredientVarianceReport,
  useMonthlyPnlReport,
  useStaffPayoutsReport,
  type ExpenseGroupBy,
} from './useReports';

type ReportTab = 'profit' | 'pnl' | 'expenses' | 'staff' | 'dues' | 'variance';
type ProfitSortKey =
  | 'bill_no'
  | 'event_date'
  | 'title'
  | 'bill_total_paise'
  | 'expenses_paise'
  | 'staff_cost_paise'
  | 'stock_cost_paise'
  | 'profit_paise'
  | 'margin';

const PRESETS: DatePreset[] = [
  'this_month',
  'last_month',
  'last_30_days',
  'this_fy',
  'last_fy',
  'custom',
];

const AGE_BUCKETS: AgeBucket[] = ['0_30', '31_60', '61_90', 'over_90'];

const EXPENSE_GROUPS: ExpenseGroupBy[] = [
  'category',
  'vendor',
  'event',
  'mode',
  'month',
];

function StatusBlock({
  isLoading,
  isError,
  error,
  onRetry,
}: {
  isLoading: boolean;
  isError: boolean;
  error: unknown;
  onRetry: () => void;
}) {
  const { t } = useTranslation();
  if (isLoading) {
    return (
      <div className="space-y-2">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-12 animate-pulse rounded-md border bg-muted/40" />
        ))}
      </div>
    );
  }
  if (isError) {
    return (
      <Card>
        <CardContent className="flex items-center justify-between p-4 text-sm text-destructive">
          <span>{error instanceof Error ? error.message : t('common.loadError')}</span>
          <Button type="button" variant="outline" size="sm" onClick={onRetry}>
            <RefreshCw className="h-3.5 w-3.5" />
            {t('common.retry')}
          </Button>
        </CardContent>
      </Card>
    );
  }
  return null;
}

export function ReportsPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<ReportTab>('profit');

  const [preset, setPreset] = useState<DatePreset>('this_month');
  const [range, setRange] = useState<DateRange>(() => getPresetDateRange('this_month'));

  const handlePresetChange = (next: DatePreset) => {
    setPreset(next);
    if (next !== 'custom') {
      setRange(getPresetDateRange(next));
    }
  };

  // Tab 1: Profit per event
  const [statusFilter, setStatusFilter] = useState<'exclude_cancelled' | 'all' | EventStatus>(
    'exclude_cancelled',
  );
  const [sortKey, setSortKey] = useState<ProfitSortKey>('event_date');
  const [sortAsc, setSortAsc] = useState(false);

  const eventFinQuery = useEventFinancialsReport(range);
  const pnlQuery = useMonthlyPnlReport(range);
  const [expenseGroup, setExpenseGroup] = useState<ExpenseGroupBy>('category');
  const expenseQuery = useExpenseTotalsReport(range, expenseGroup);
  const staffQuery = useStaffPayoutsReport(range);
  const duesQuery = useDuesReport();

  const nonCancelledEvents = useMemo(
    () => (eventFinQuery.data ?? []).filter((e) => e.status !== 'cancelled'),
    [eventFinQuery.data],
  );
  const nonCancelledIds = useMemo(
    () => nonCancelledEvents.map((e) => e.event_id),
    [nonCancelledEvents],
  );
  const eventById = useMemo(
    () => new Map(nonCancelledEvents.map((e) => [e.event_id, e])),
    [nonCancelledEvents],
  );
  const varianceQuery = useIngredientVarianceReport(nonCancelledIds);
  const [over10Only, setOver10Only] = useState(false);
  const [expandedItem, setExpandedItem] = useState<string | null>(null);

  const varianceSummary = useMemo(() => {
    const map = new Map<
      string,
      {
        item_id: string;
        name_en: string;
        unit: string;
        planned: number;
        issued: number;
        variance: number;
        costPaise: number;
        events: { event_id: string; planned: number; issued: number; variance: number; costPaise: number }[];
      }
    >();
    for (const r of varianceQuery.data ?? []) {
      const cur = map.get(r.item_id) ?? {
        item_id: r.item_id,
        name_en: r.name_en,
        unit: r.unit,
        planned: 0,
        issued: 0,
        variance: 0,
        costPaise: 0,
        events: [],
      };
      const p = Number(r.planned_qty);
      const i = Number(r.issued_qty);
      const v = Number(r.variance_qty);
      const c = r.issued_cost_paise ?? 0;
      cur.planned += p;
      cur.issued += i;
      cur.variance += v;
      cur.costPaise += c;
      cur.events.push({ event_id: r.event_id, planned: p, issued: i, variance: v, costPaise: c });
      map.set(r.item_id, cur);
    }
    return Array.from(map.values())
      .map((row) => ({ ...row, pct: calcVariancePct(row.planned, row.variance) }))
      .filter((row) => (!over10Only ? true : row.pct !== null && row.pct > 10));
  }, [varianceQuery.data, over10Only]);

  const profitRows = useMemo(() => {
    const raw = eventFinQuery.data ?? [];
    const filtered = raw.filter((r) => {
      if (statusFilter === 'exclude_cancelled') return r.status !== 'cancelled';
      if (statusFilter === 'all') return true;
      return r.status === statusFilter;
    });

    const withMargin = filtered.map((r) => ({
      ...r,
      margin: r.bill_total_paise > 0 ? (r.profit_paise / r.bill_total_paise) * 100 : 0,
    }));

    return withMargin.sort((a, b) => {
      let cmp = 0;
      if (sortKey === 'title') {
        cmp = (a.title ?? '').localeCompare(b.title ?? '');
      } else if (sortKey === 'event_date') {
        cmp = a.event_date.localeCompare(b.event_date);
      } else {
        cmp = a[sortKey] - b[sortKey];
      }
      return sortAsc ? cmp : -cmp;
    });
  }, [eventFinQuery.data, statusFilter, sortKey, sortAsc]);

  const profitTotals = useMemo(() => {
    let bill = 0;
    let exp = 0;
    let staff = 0;
    let stock = 0;
    let profit = 0;
    for (const r of profitRows) {
      bill += r.bill_total_paise;
      exp += r.expenses_paise;
      staff += r.staff_cost_paise;
      stock += r.stock_cost_paise;
      profit += r.profit_paise;
    }
    return {
      bill,
      exp,
      staff,
      stock,
      profit,
      margin: bill > 0 ? (profit / bill) * 100 : 0,
    };
  }, [profitRows]);

  const toggleSort = (key: ProfitSortKey) => {
    if (sortKey === key) setSortAsc((p) => !p);
    else {
      setSortKey(key);
      setSortAsc(false);
    }
  };

  // Tab 2: Monthly P&L chart data
  const pnlChartData = useMemo(
    () =>
      (pnlQuery.data ?? []).map((row) => ({
        month: row.month.slice(0, 7),
        revenue: paiseToRupeesNumber(row.revenue_paise),
        cost: paiseToRupeesNumber(row.event_cost_paise + row.overhead_paise),
        profit: paiseToRupeesNumber(row.profit_paise),
      })),
    [pnlQuery.data],
  );

  // Tab 3: Expense totals
  const expenseGrandTotal = useMemo(
    () => (expenseQuery.data ?? []).reduce((s, r) => s + Number(r.total_paise), 0),
    [expenseQuery.data],
  );

  const expenseChartData = useMemo(
    () =>
      (expenseQuery.data ?? []).slice(0, 10).map((row) => ({
        name: row.label,
        amount: paiseToRupeesNumber(Number(row.total_paise)),
      })),
    [expenseQuery.data],
  );

  const openExpenseDrilldown = (grpKey: string) => {
    const params = new URLSearchParams();
    if (expenseGroup === 'month') {
      const [y, m] = grpKey.split('-').map(Number);
      const lastDay = new Date(y, m, 0).getDate();
      const mStart = `${grpKey}-01`;
      const mEnd = `${grpKey}-${String(lastDay).padStart(2, '0')}`;
      params.set('fromDate', mStart > range.from ? mStart : range.from);
      params.set('toDate', mEnd < range.to ? mEnd : range.to);
    } else {
      params.set('fromDate', range.from);
      params.set('toDate', range.to);
      if (expenseGroup === 'category' && grpKey !== 'none') params.set('categoryId', grpKey);
      if (expenseGroup === 'vendor' && grpKey !== 'none') params.set('vendorId', grpKey);
      if (expenseGroup === 'event') {
        if (grpKey === 'overhead') params.set('overheadOnly', '1');
        else params.set('eventId', grpKey);
      }
      if (expenseGroup === 'mode') params.set('mode', grpKey);
    }
    navigate(`/expenses?${params.toString()}`);
  };

  // Tab 5: Dues aging
  const todayIso = toIsoDate(new Date());
  const receivableBuckets = useMemo(() => {
    const map = new Map<AgeBucket, { rows: typeof duesQuery.data extends infer T ? T extends { receivables: infer R } ? R : never : never; totalPaise: number }>();
    for (const b of AGE_BUCKETS) {
      map.set(b, { rows: [], totalPaise: 0 });
    }
    for (const r of duesQuery.data?.receivables ?? []) {
      const age = Math.max(0, daysBetween(r.event_date, todayIso));
      const bucket = getAgeBucket(age);
      const entry = map.get(bucket)!;
      entry.rows.push(r);
      entry.totalPaise += r.due_paise;
    }
    return map;
  }, [duesQuery.data?.receivables, todayIso]);

  const handleExportExcel = () => {
    if (activeTab === 'profit') {
      exportRowsToExcel(
        `profit-per-event-${range.from}-to-${range.to}.xlsx`,
        'Profit Per Event',
        profitRows.map((r) => ({
          'Bill No': r.bill_no,
          Date: parseIsoDate(r.event_date),
          Title: r.title || `#${r.bill_no}`,
          'Bill Total (INR)': paiseToRupeesNumber(r.bill_total_paise),
          'Expenses (INR)': paiseToRupeesNumber(r.expenses_paise),
          'Staff Cost (INR)': paiseToRupeesNumber(r.staff_cost_paise),
          'Stock Used (INR)': paiseToRupeesNumber(r.stock_cost_paise),
          'Profit (INR)': paiseToRupeesNumber(r.profit_paise),
          'Margin %': Number(r.margin.toFixed(1)),
        })),
      );
    } else if (activeTab === 'pnl') {
      exportRowsToExcel(
        `monthly-pnl-${range.from}-to-${range.to}.xlsx`,
        'Monthly PnL',
        (pnlQuery.data ?? []).map((r) => ({
          Month: parseIsoDate(r.month),
          'Revenue (INR)': paiseToRupeesNumber(r.revenue_paise),
          'Event Cost (INR)': paiseToRupeesNumber(r.event_cost_paise),
          'Overhead (INR)': paiseToRupeesNumber(r.overhead_paise),
          'Profit (INR)': paiseToRupeesNumber(r.profit_paise),
        })),
      );
    } else if (activeTab === 'expenses') {
      exportRowsToExcel(
        `expenses-${expenseGroup}-${range.from}-to-${range.to}.xlsx`,
        'Expenses',
        (expenseQuery.data ?? []).map((r) => ({
          Group: r.label,
          Entries: Number(r.entries),
          'Total (INR)': paiseToRupeesNumber(Number(r.total_paise)),
          'Share %':
            expenseGrandTotal > 0
              ? Number(((Number(r.total_paise) / expenseGrandTotal) * 100).toFixed(1))
              : 0,
        })),
      );
    } else if (activeTab === 'staff') {
      exportRowsToExcel(
        `staff-payouts-${range.from}-to-${range.to}.xlsx`,
        'Staff Payouts',
        (staffQuery.data ?? []).map((r) => ({
          Staff: r.name,
          'Earned (INR)': paiseToRupeesNumber(Number(r.earned_paise)),
          'Paid Out (INR)': paiseToRupeesNumber(Number(r.paid_out_paise)),
          'Advances Given (INR)': paiseToRupeesNumber(Number(r.advances_given_paise)),
          'Net Due (INR)': paiseToRupeesNumber(Number(r.net_due_paise)),
        })),
      );
    } else if (activeTab === 'dues') {
      const rows = (duesQuery.data?.receivables ?? []).map((r) => ({
        Type: 'Client Receivable',
        Name: r.title || `#${r.bill_no}`,
        Date: parseIsoDate(r.event_date),
        'Age (Days)': Math.max(0, daysBetween(r.event_date, todayIso)),
        'Due (INR)': paiseToRupeesNumber(r.due_paise),
      }));
      for (const v of duesQuery.data?.payables ?? []) {
        rows.push({
          Type: 'Vendor Payable',
          Name: v.name,
          Date: parseIsoDate(todayIso),
          'Age (Days)': 0,
          'Due (INR)': paiseToRupeesNumber(v.payable_paise),
        });
      }
      exportRowsToExcel(`dues-${todayIso}.xlsx`, 'Dues', rows);
    } else if (activeTab === 'variance') {
      exportRowsToExcel(
        `ingredient-variance-${range.from}-to-${range.to}.xlsx`,
        'Consumption vs Estimate',
        varianceSummary.map((r) => ({
          Item: r.name_en,
          Unit: r.unit,
          Planned: r.planned,
          Issued: r.issued,
          Variance: r.variance,
          'Variance %': r.pct !== null ? Number(r.pct.toFixed(1)) : null,
          'Cost (INR)': paiseToRupeesNumber(r.costPaise),
        })),
      );
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold tracking-tight">{t('nav.reports')}</h1>
        <div className="no-print flex flex-wrap gap-2">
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

      {/* Shared date range bar */}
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

      {/* Tabs */}
      <div className="no-print flex gap-1 overflow-x-auto border-b pb-px">
        {(['profit', 'pnl', 'expenses', 'staff', 'dues', 'variance'] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setActiveTab(tab)}
            className={cn(
              'shrink-0 cursor-pointer border-b-2 px-3 py-2 text-sm font-medium',
              activeTab === tab
                ? 'border-primary text-primary'
                : 'border-transparent text-muted-foreground hover:text-foreground',
            )}
          >
            {t(REPORT_TAB_KEY[tab])}
          </button>
        ))}
      </div>

      {/* Print-only header */}
      <div className="hidden print:block">
        <p className="text-sm font-semibold">
          {t(REPORT_TAB_KEY[activeTab])} ({formatDate(range.from)} – {formatDate(range.to)})
        </p>
      </div>

      {/* Tab 1: Profit per event */}
      {activeTab === 'profit' && (
        <div className="space-y-3">
          <div className="no-print flex items-center gap-2">
            <select
              aria-label={t('common.status')}
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as 'exclude_cancelled' | 'all' | EventStatus)
              }
              className="h-9 rounded-md border border-input bg-background px-2.5 text-sm"
            >
              <option value="exclude_cancelled">{t('reports.excludeCancelled')}</option>
              <option value="all">{t('reports.allStatuses')}</option>
              {(
                ['enquiry', 'quotation', 'confirmed', 'in_progress', 'completed', 'settled', 'cancelled'] as const
              ).map((st) => (
                <option key={st} value={st}>
                  {t(EVENT_STATUS_KEY[st])}
                </option>
              ))}
            </select>
          </div>

          <StatusBlock
            isLoading={eventFinQuery.isLoading}
            isError={eventFinQuery.isError}
            error={eventFinQuery.error}
            onRetry={() => void eventFinQuery.refetch()}
          />

          {!eventFinQuery.isLoading && !eventFinQuery.isError && (
            profitRows.length === 0 ? (
              <Card>
                <CardContent className="p-6 text-center text-sm text-muted-foreground">
                  {t('reports.empty')}
                </CardContent>
              </Card>
            ) : (
              <Card>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="border-b bg-muted/40 text-left text-xs text-muted-foreground">
                      <tr>
                        {(
                          [
                            ['bill_no', t('orders.billNo'), false],
                            ['event_date', t('common.date'), false],
                            ['title', t('orders.titleField'), false],
                            ['bill_total_paise', t('reports.billTotal'), true],
                            ['expenses_paise', t('dashboard.expenses'), true],
                            ['staff_cost_paise', t('reports.staffCost'), true],
                            ['stock_cost_paise', t('orders.stockUsed'), true],
                            ['profit_paise', t('dashboard.profit'), true],
                            ['margin', t('reports.marginPct'), true],
                          ] as [ProfitSortKey, string, boolean][]
                        ).map(([key, label, right]) => (
                          <th key={key} className={cn('px-3 py-2.5 font-medium', right && 'text-right')}>
                            <button
                              type="button"
                              onClick={() => toggleSort(key)}
                              className="inline-flex cursor-pointer items-center gap-1 hover:text-foreground"
                            >
                              {label}
                              <ArrowDownUp className="h-3 w-3 opacity-60" />
                            </button>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {profitRows.map((r) => (
                        <tr key={r.event_id} className="hover:bg-muted/30">
                          <td className="px-3 py-2 tabular-nums">#{r.bill_no}</td>
                          <td className="px-3 py-2 tabular-nums">{formatDate(r.event_date)}</td>
                          <td className="px-3 py-2">
                            <Link
                              to={`/orders/${r.event_id}`}
                              className="font-medium text-primary hover:underline"
                            >
                              {r.title || `#${r.bill_no}`}
                            </Link>
                          </td>
                          <td className="px-3 py-2 text-right tabular-nums">
                            {formatINR(r.bill_total_paise)}
                          </td>
                          <td className="px-3 py-2 text-right tabular-nums">
                            {formatINR(r.expenses_paise)}
                          </td>
                          <td className="px-3 py-2 text-right tabular-nums">
                            {formatINR(r.staff_cost_paise)}
                          </td>
                          <td className="px-3 py-2 text-right tabular-nums">
                            {formatINR(r.stock_cost_paise)}
                          </td>
                          <td
                            className={cn(
                              'px-3 py-2 text-right font-semibold tabular-nums',
                              r.profit_paise < 0 ? 'text-destructive' : '',
                            )}
                          >
                            {formatINR(r.profit_paise)}
                          </td>
                          <td className="px-3 py-2 text-right tabular-nums">
                            {r.margin.toFixed(1)}%
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot className="border-t bg-muted/40 font-semibold">
                      <tr>
                        <td className="px-3 py-2.5" colSpan={3}>
                          {t('common.total')} ({profitRows.length})
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums">
                          {formatINR(profitTotals.bill)}
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums">
                          {formatINR(profitTotals.exp)}
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums">
                          {formatINR(profitTotals.staff)}
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums">
                          {formatINR(profitTotals.stock)}
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums">
                          {formatINR(profitTotals.profit)}
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums">
                          {profitTotals.margin.toFixed(1)}%
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </Card>
            )
          )}
        </div>
      )}

      {/* Tab 2: Monthly P&L */}
      {activeTab === 'pnl' && (
        <div className="space-y-4">
          <StatusBlock
            isLoading={pnlQuery.isLoading}
            isError={pnlQuery.isError}
            error={pnlQuery.error}
            onRetry={() => void pnlQuery.refetch()}
          />
          {!pnlQuery.isLoading && !pnlQuery.isError && (
            (pnlQuery.data ?? []).length === 0 ? (
              <Card>
                <CardContent className="p-6 text-center text-sm text-muted-foreground">
                  {t('reports.empty')}
                </CardContent>
              </Card>
            ) : (
              <>
                <Card>
                  <CardContent className="h-72 p-4">
                    <ResponsiveContainer width="100%" height="100%">
                      <ComposedChart data={pnlChartData}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="month" />
                        <YAxis />
                        <Tooltip />
                        <Legend />
                        <Bar dataKey="revenue" name={t('reports.revenue')} fill="#16a34a" />
                        <Bar dataKey="cost" name={t('reports.totalCost')} fill="#f59e0b" />
                        <Line
                          type="monotone"
                          dataKey="profit"
                          name={t('dashboard.profit')}
                          stroke="#2563eb"
                          strokeWidth={2}
                        />
                      </ComposedChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>

                <Card>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="border-b bg-muted/40 text-left text-xs text-muted-foreground">
                        <tr>
                          <th className="px-3 py-2.5">{t('reports.month')}</th>
                          <th className="px-3 py-2.5 text-right">{t('reports.revenue')}</th>
                          <th className="px-3 py-2.5 text-right">{t('reports.eventCosts')}</th>
                          <th className="px-3 py-2.5 text-right">{t('reports.overhead')}</th>
                          <th className="px-3 py-2.5 text-right">{t('dashboard.profit')}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {(pnlQuery.data ?? []).map((r) => (
                          <tr key={r.month}>
                            <td className="px-3 py-2 font-medium tabular-nums">
                              {r.month.slice(0, 7)}
                            </td>
                            <td className="px-3 py-2 text-right tabular-nums">
                              {formatINR(r.revenue_paise)}
                            </td>
                            <td className="px-3 py-2 text-right tabular-nums">
                              {formatINR(r.event_cost_paise)}
                            </td>
                            <td className="px-3 py-2 text-right tabular-nums">
                              {formatINR(r.overhead_paise)}
                            </td>
                            <td
                              className={cn(
                                'px-3 py-2 text-right font-semibold tabular-nums',
                                r.profit_paise < 0 ? 'text-destructive' : '',
                              )}
                            >
                              {formatINR(r.profit_paise)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </Card>
              </>
            )
          )}
        </div>
      )}

      {/* Tab 3: Expenses */}
      {activeTab === 'expenses' && (
        <div className="space-y-4">
          <div className="no-print flex flex-wrap items-center gap-2">
            <span className="text-sm font-medium">{t('reports.groupBy')}:</span>
            {EXPENSE_GROUPS.map((g) => (
              <Button
                key={g}
                type="button"
                size="sm"
                variant={expenseGroup === g ? 'default' : 'outline'}
                onClick={() => setExpenseGroup(g)}
              >
                {t(EXPENSE_GROUP_KEY[g])}
              </Button>
            ))}
          </div>

          <StatusBlock
            isLoading={expenseQuery.isLoading}
            isError={expenseQuery.isError}
            error={expenseQuery.error}
            onRetry={() => void expenseQuery.refetch()}
          />

          {!expenseQuery.isLoading && !expenseQuery.isError && (
            (expenseQuery.data ?? []).length === 0 ? (
              <Card>
                <CardContent className="p-6 text-center text-sm text-muted-foreground">
                  {t('reports.empty')}
                </CardContent>
              </Card>
            ) : (
              <>
                <Card>
                  <CardContent className="h-64 p-4">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={expenseChartData}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="name" />
                        <YAxis />
                        <Tooltip />
                        <Bar dataKey="amount" name={t('common.amount')} fill="#ea580c" />
                      </BarChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>

                <Card>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="border-b bg-muted/40 text-left text-xs text-muted-foreground">
                        <tr>
                          <th className="px-3 py-2.5">{t(EXPENSE_GROUP_KEY[expenseGroup])}</th>
                          <th className="px-3 py-2.5 text-right">{t('reports.entries')}</th>
                          <th className="px-3 py-2.5 text-right">{t('common.total')}</th>
                          <th className="px-3 py-2.5 text-right">{t('reports.sharePct')}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {(expenseQuery.data ?? []).map((r) => {
                          const total = Number(r.total_paise);
                          const pct =
                            expenseGrandTotal > 0 ? (total / expenseGrandTotal) * 100 : 0;
                          return (
                            <tr
                              key={r.grp_key}
                              onClick={() => openExpenseDrilldown(r.grp_key)}
                              className="cursor-pointer hover:bg-muted/40"
                            >
                              <td className="px-3 py-2 font-medium text-primary hover:underline">
                                {r.label}
                              </td>
                              <td className="px-3 py-2 text-right tabular-nums">
                                {r.entries}
                              </td>
                              <td className="px-3 py-2 text-right font-semibold tabular-nums">
                                {formatINR(total)}
                              </td>
                              <td className="px-3 py-2 text-right tabular-nums">
                                {pct.toFixed(1)}%
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                      <tfoot className="border-t bg-muted/40 font-semibold">
                        <tr>
                          <td className="px-3 py-2.5" colSpan={2}>
                            {t('common.total')}
                          </td>
                          <td className="px-3 py-2.5 text-right tabular-nums">
                            {formatINR(expenseGrandTotal)}
                          </td>
                          <td className="px-3 py-2.5 text-right tabular-nums">100.0%</td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </Card>
              </>
            )
          )}
        </div>
      )}

      {/* Tab 4: Staff payouts */}
      {activeTab === 'staff' && (
        <div className="space-y-3">
          <StatusBlock
            isLoading={staffQuery.isLoading}
            isError={staffQuery.isError}
            error={staffQuery.error}
            onRetry={() => void staffQuery.refetch()}
          />
          {!staffQuery.isLoading && !staffQuery.isError && (
            (staffQuery.data ?? []).length === 0 ? (
              <Card>
                <CardContent className="p-6 text-center text-sm text-muted-foreground">
                  {t('reports.empty')}
                </CardContent>
              </Card>
            ) : (
              <Card>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="border-b bg-muted/40 text-left text-xs text-muted-foreground">
                      <tr>
                        <th className="px-3 py-2.5">{t('common.name')}</th>
                        <th className="px-3 py-2.5 text-right">{t('reports.earned')}</th>
                        <th className="px-3 py-2.5 text-right">{t('reports.paidOut')}</th>
                        <th className="px-3 py-2.5 text-right">{t('reports.advancesGiven')}</th>
                        <th className="px-3 py-2.5 text-right">{t('staff.netDue')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {(staffQuery.data ?? []).map((r) => (
                        <tr key={r.staff_id} className="hover:bg-muted/30">
                          <td className="px-3 py-2">
                            <Link
                              to={`/staff/${r.staff_id}`}
                              className="font-medium text-primary hover:underline"
                            >
                              {r.name}
                            </Link>
                          </td>
                          <td className="px-3 py-2 text-right tabular-nums">
                            {formatINR(Number(r.earned_paise))}
                          </td>
                          <td className="px-3 py-2 text-right tabular-nums">
                            {formatINR(Number(r.paid_out_paise))}
                          </td>
                          <td className="px-3 py-2 text-right tabular-nums">
                            {formatINR(Number(r.advances_given_paise))}
                          </td>
                          <td className="px-3 py-2 text-right font-semibold tabular-nums">
                            {formatINR(Number(r.net_due_paise))}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            )
          )}
        </div>
      )}

      {/* Tab 5: Dues */}
      {activeTab === 'dues' && (
        <div className="space-y-5">
          <StatusBlock
            isLoading={duesQuery.isLoading}
            isError={duesQuery.isError}
            error={duesQuery.error}
            onRetry={() => void duesQuery.refetch()}
          />
          {!duesQuery.isLoading && !duesQuery.isError && duesQuery.data && (
            <>
              <div className="space-y-3">
                <h2 className="text-lg font-semibold">{t('reports.clientReceivables')}</h2>
                {duesQuery.data.receivables.length === 0 ? (
                  <Card>
                    <CardContent className="p-4 text-sm text-muted-foreground">
                      {t('reports.empty')}
                    </CardContent>
                  </Card>
                ) : (
                  AGE_BUCKETS.map((bucket) => {
                    const group = receivableBuckets.get(bucket)!;
                    if (group.rows.length === 0) return null;
                    return (
                      <Card key={bucket}>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 bg-muted/30 py-2.5">
                          <CardTitle className="text-sm">
                            {t(AGE_BUCKET_KEY[bucket])} ({group.rows.length})
                          </CardTitle>
                          <span className="text-sm font-semibold tabular-nums">
                            {formatINR(group.totalPaise)}
                          </span>
                        </CardHeader>
                        <div className="overflow-x-auto">
                          <table className="w-full text-sm">
                            <tbody className="divide-y">
                              {group.rows.map((r) => (
                                <tr key={r.event_id} className="hover:bg-muted/30">
                                  <td className="px-3 py-2 tabular-nums">#{r.bill_no}</td>
                                  <td className="px-3 py-2 tabular-nums">
                                    {formatDate(r.event_date)}
                                  </td>
                                  <td className="px-3 py-2">
                                    <Link
                                      to={`/orders/${r.event_id}`}
                                      className="font-medium text-primary hover:underline"
                                    >
                                      {r.title || `#${r.bill_no}`}
                                    </Link>
                                  </td>
                                  <td className="px-3 py-2 text-right font-semibold tabular-nums">
                                    {formatINR(r.due_paise)}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </Card>
                    );
                  })
                )}
              </div>

              <div className="space-y-3">
                <h2 className="text-lg font-semibold">{t('reports.vendorPayables')}</h2>
                {duesQuery.data.payables.length === 0 ? (
                  <Card>
                    <CardContent className="p-4 text-sm text-muted-foreground">
                      {t('reports.empty')}
                    </CardContent>
                  </Card>
                ) : (
                  <Card>
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead className="border-b bg-muted/40 text-left text-xs text-muted-foreground">
                          <tr>
                            <th className="px-3 py-2.5">{t('vendors.title')}</th>
                            <th className="px-3 py-2.5 text-right">{t('dashboard.vendorPayable')}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y">
                          {duesQuery.data.payables.map((v) => (
                            <tr key={v.vendor_id} className="hover:bg-muted/30">
                              <td className="px-3 py-2">
                                <Link
                                  to={`/vendors/${v.vendor_id}`}
                                  className="font-medium text-primary hover:underline"
                                >
                                  {v.name}
                                </Link>
                              </td>
                              <td className="px-3 py-2 text-right font-semibold tabular-nums">
                                {formatINR(v.payable_paise)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </Card>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {/* Tab 6: Consumption vs estimate */}
      {activeTab === 'variance' && (
        <div className="space-y-3">
          <div className="no-print flex items-center gap-2">
            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="h-4 w-4 accent-primary"
                checked={over10Only}
                onChange={(e) => setOver10Only(e.target.checked)}
              />
              {t('reports.over10Only')}
            </label>
          </div>

          <StatusBlock
            isLoading={eventFinQuery.isLoading || varianceQuery.isLoading}
            isError={varianceQuery.isError}
            error={varianceQuery.error}
            onRetry={() => void varianceQuery.refetch()}
          />

          {!eventFinQuery.isLoading && !varianceQuery.isLoading && !varianceQuery.isError && (
            varianceSummary.length === 0 ? (
              <Card>
                <CardContent className="p-6 text-center text-sm text-muted-foreground">
                  {t('reports.empty')}
                </CardContent>
              </Card>
            ) : (
              <Card>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="border-b bg-muted/40 text-left text-xs text-muted-foreground">
                      <tr>
                        <th className="px-3 py-2.5">{t('inventory.item')}</th>
                        <th className="px-3 py-2.5 text-right">{t('orders.stock.planned')}</th>
                        <th className="px-3 py-2.5 text-right">{t('orders.stock.issued')}</th>
                        <th className="px-3 py-2.5 text-right">{t('orders.stock.variance')}</th>
                        <th className="px-3 py-2.5 text-right">{t('orders.stock.cost')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {varianceSummary.map((r) => {
                        const band = getVarianceBand(r.pct);
                        const isExpanded = expandedItem === r.item_id;
                        return (
                          <>
                            <tr
                              key={r.item_id}
                              onClick={() => setExpandedItem(isExpanded ? null : r.item_id)}
                              className="cursor-pointer hover:bg-muted/30"
                            >
                              <td className="px-3 py-2 font-medium text-primary hover:underline">
                                {r.name_en} ({r.events.length})
                              </td>
                              <td className="px-3 py-2 text-right tabular-nums">
                                {r.planned} {r.unit}
                              </td>
                              <td className="px-3 py-2 text-right tabular-nums">
                                {r.issued} {r.unit}
                              </td>
                              <td
                                className={cn(
                                  'px-3 py-2 text-right font-semibold tabular-nums',
                                  band === 'red' && 'text-destructive',
                                  band === 'amber' && 'text-amber-700',
                                )}
                              >
                                {r.variance > 0 ? `+${r.variance}` : r.variance} {r.unit}
                                {r.pct !== null ? ` (${r.pct.toFixed(1)}%)` : ' (—)'}
                              </td>
                              <td className="px-3 py-2 text-right tabular-nums">
                                {formatINR(r.costPaise)}
                              </td>
                            </tr>
                            {isExpanded &&
                              r.events.map((ev) => {
                                const info = eventById.get(ev.event_id);
                                return (
                                  <tr key={`${r.item_id}-${ev.event_id}`} className="bg-muted/20 text-xs">
                                    <td className="px-6 py-1.5">
                                      <Link
                                        to={`/orders/${ev.event_id}`}
                                        className="text-primary hover:underline"
                                      >
                                        {info ? `${formatDate(info.event_date)} — ${info.title || `#${info.bill_no}`}` : ev.event_id}
                                      </Link>
                                    </td>
                                    <td className="px-3 py-1.5 text-right tabular-nums">
                                      {ev.planned} {r.unit}
                                    </td>
                                    <td className="px-3 py-1.5 text-right tabular-nums">
                                      {ev.issued} {r.unit}
                                    </td>
                                    <td className="px-3 py-1.5 text-right tabular-nums">
                                      {ev.variance > 0 ? `+${ev.variance}` : ev.variance} {r.unit}
                                    </td>
                                    <td className="px-3 py-1.5 text-right tabular-nums">
                                      {formatINR(ev.costPaise)}
                                    </td>
                                  </tr>
                                );
                              })}
                          </>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </Card>
            )
          )}
        </div>
      )}
    </div>
  );
}
