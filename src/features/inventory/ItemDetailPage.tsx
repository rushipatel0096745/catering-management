import { useMemo } from 'react';
import { ArrowLeft } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useAuth } from '@/features/auth/useAuth';
import { paiseToRupeesNumber } from '@/features/reports/reportUtils';
import { formatDate } from '@/lib/format';
import { ITEM_KIND_KEY, STOCK_MOVE_TYPE_KEY } from '@/lib/i18nKeys';
import { formatINR } from '@/lib/money';
import {
  useItemPriceHistory,
  useItemsList,
  useStockBalance,
  useStockMovements,
  type OfficeMovementRow,
} from './useInventory';

const LINE_COLORS = ['#b45309', '#2563eb', '#16a34a', '#9333ea', '#dc2626'];

export function ItemDetailPage() {
  const { t } = useTranslation();
  const { id } = useParams<{ id: string }>();
  const role = useAuth((s) => s.profile?.role);
  const isSupervisor = role === 'supervisor';

  const { data: items = [] } = useItemsList();
  const { data: balances = [] } = useStockBalance();
  const { data: movements = [], isLoading: movLoading } = useStockMovements(isSupervisor, id);
  const { data: priceHistory = [] } = useItemPriceHistory(!isSupervisor, id);

  const item = useMemo(() => items.find((i) => i.id === id), [items, id]);
  const balance = useMemo(() => balances.find((b) => b.item_id === id), [balances, id]);

  // Build Recharts data: one row per move_date, one series per vendor
  const { chartData, vendors } = useMemo(() => {
    const vendorSet = new Set<string>();
    const byDate = new Map<string, Record<string, string | number>>();
    const sorted = [...priceHistory].sort((a, b) => a.move_date.localeCompare(b.move_date));
    for (const p of sorted) {
      const vName = p.vendor_name || t('inventory.noVendor');
      vendorSet.add(vName);
      const row = byDate.get(p.move_date) ?? { date: p.move_date };
      row[vName] = paiseToRupeesNumber(p.unit_cost_paise);
      byDate.set(p.move_date, row);
    }
    return {
      chartData: Array.from(byDate.values()),
      vendors: Array.from(vendorSet),
    };
  }, [priceHistory, t]);

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Button asChild variant="ghost" size="icon">
            <Link to="/inventory" aria-label={t('common.back')}>
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">
              {item?.name_en ?? t('nav.inventory')}
            </h1>
            {item && (
              <p className="text-xs text-muted-foreground">
                {t(ITEM_KIND_KEY[item.kind])} · {t('inventory.balance')}:{' '}
                <strong className="text-foreground">
                  {balance?.balance ?? 0} {item.unit}
                </strong>
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Price history chart & table (office roles only) */}
      {!isSupervisor && priceHistory.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t('inventory.priceHistory')}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="date" />
                  <YAxis />
                  <Tooltip />
                  <Legend />
                  {vendors.map((v, idx) => (
                    <Line
                      key={v}
                      type="monotone"
                      dataKey={v}
                      stroke={LINE_COLORS[idx % LINE_COLORS.length]}
                      strokeWidth={2}
                      connectNulls
                    />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b bg-muted/40 text-left text-xs text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2">{t('common.date')}</th>
                    <th className="px-3 py-2">{t('expenses.vendor')}</th>
                    <th className="px-3 py-2 text-right">{t('orders.qty')}</th>
                    <th className="px-3 py-2 text-right">{t('inventory.pricePerUnit')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {priceHistory.map((p, idx) => (
                    <tr key={`${p.move_date}-${idx}`}>
                      <td className="px-3 py-2 tabular-nums">{formatDate(p.move_date)}</td>
                      <td className="px-3 py-2">{p.vendor_name ?? '—'}</td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        {p.qty} {p.unit}
                      </td>
                      <td className="px-3 py-2 text-right font-semibold tabular-nums">
                        {formatINR(p.unit_cost_paise)} / {p.unit}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Movement history */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t('nav.stockMovements')}</CardTitle>
        </CardHeader>
        <CardContent>
          {movLoading ? (
            <div className="h-24 animate-pulse rounded bg-muted/40" />
          ) : movements.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t('inventory.noMovements')}</p>
          ) : (
            <div className="divide-y">
              {movements.map((m) => {
                const officeRow = !isSupervisor ? (m as OfficeMovementRow) : null;
                return (
                  <div
                    key={m.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs text-muted-foreground tabular-nums">
                          {formatDate(m.move_date)}
                        </span>
                        <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium">
                          {t(STOCK_MOVE_TYPE_KEY[m.move_type])}
                        </span>
                        {officeRow?.events && (
                          <Link
                            to={`/orders/${officeRow.events.id}`}
                            className="text-xs text-primary hover:underline"
                          >
                            {officeRow.events.title || `#${officeRow.events.bill_no}`}
                          </Link>
                        )}
                      </div>
                      {m.note && <p className="text-xs text-muted-foreground">{m.note}</p>}
                    </div>
                    <div className="text-right tabular-nums">
                      <span className="font-semibold">
                        {m.qty} {item?.unit ?? ''}
                      </span>
                      {!isSupervisor && officeRow?.unit_cost_paise !== null && officeRow?.unit_cost_paise !== undefined && (
                        <p className="text-xs text-muted-foreground">
                          {formatINR(officeRow.unit_cost_paise)} / {item?.unit ?? ''}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
