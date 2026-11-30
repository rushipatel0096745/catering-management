import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Download,
  Package,
  RefreshCw,
  Share2,
  ShoppingCart,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/features/auth/useAuth';
import { exportRowsToExcel } from '@/features/reports/exportExcel';
import { paiseToRupeesNumber } from '@/features/reports/reportUtils';
import { displayName } from '@/lib/format';
import { ITEM_KIND_KEY } from '@/lib/i18nKeys';
import { formatINR } from '@/lib/money';
import { cn } from '@/lib/utils';
import type { ItemKind } from '@/types/database';
import { suggestReorderQty } from './inventoryUtils';
import { useItemPriceHistory, useStockBalance, useStockValue } from './useInventory';

export function InventoryPage() {
  const { t, i18n } = useTranslation();
  const role = useAuth((s) => s.profile?.role);
  const isSupervisor = role === 'supervisor';

  const balanceQuery = useStockBalance();
  const valueQuery = useStockValue(!isSupervisor);
  const priceQuery = useItemPriceHistory(!isSupervisor);

  const [tab, setTab] = useState<'stock' | 'reorder'>('stock');
  const [search, setSearch] = useState('');
  const [kindFilter, setKindFilter] = useState<'all' | ItemKind>('all');
  const [lowOnly, setLowOnly] = useState(false);

  const valueByItem = useMemo(() => {
    const map = new Map<string, { avg: number; val: number }>();
    for (const v of valueQuery.data ?? []) {
      map.set(v.item_id, { avg: v.avg_cost_paise, val: v.value_paise });
    }
    return map;
  }, [valueQuery.data]);

  const lastPurchaseByItem = useMemo(() => {
    const map = new Map<string, { vendor: string | null; pricePaise: number }>();
    for (const p of priceQuery.data ?? []) {
      if (!map.has(p.item_id)) {
        map.set(p.item_id, {
          vendor: p.vendor_name,
          pricePaise: p.unit_cost_paise,
        });
      }
    }
    return map;
  }, [priceQuery.data]);

  const totalStockValuePaise = useMemo(
    () => (valueQuery.data ?? []).reduce((s, r) => s + r.value_paise, 0),
    [valueQuery.data],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (balanceQuery.data ?? []).filter((b) => {
      if (kindFilter !== 'all' && b.kind !== kindFilter) return false;
      if (lowOnly && !b.low_stock) return false;
      if (!q) return true;
      return (
        b.name_en.toLowerCase().includes(q) ||
        (b.name_gu?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [balanceQuery.data, kindFilter, lowOnly, search]);

  const reorderRows = useMemo(
    () =>
      (balanceQuery.data ?? [])
        .filter((b) => b.low_stock)
        .map((b) => ({
          ...b,
          suggested: suggestReorderQty(Number(b.min_stock), Number(b.balance)),
          last: lastPurchaseByItem.get(b.item_id),
        })),
    [balanceQuery.data, lastPurchaseByItem],
  );

  const handleExportReorder = () => {
    exportRowsToExcel(
      `reorder-list-${new Date().toISOString().slice(0, 10)}.xlsx`,
      'Reorder List',
      reorderRows.map((r) => ({
        Item: r.name_en,
        Unit: r.unit,
        Balance: Number(r.balance),
        Minimum: Number(r.min_stock),
        'Suggested Qty': r.suggested,
        ...(!isSupervisor
          ? {
              'Last Vendor': r.last?.vendor ?? '',
              'Last Price (INR)': r.last ? paiseToRupeesNumber(r.last.pricePaise) : null,
            }
          : {}),
      })),
    );
  };

  const handleWhatsAppReorder = () => {
    const lines = reorderRows.map(
      (r) =>
        `• ${r.name_en}: ${r.suggested} ${r.unit}${r.last?.vendor ? ` (${r.last.vendor})` : ''}`,
    );
    const text = `${t('inventory.reorderList')}:\n${lines.join('\n')}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
  };

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{t('nav.inventory')}</h1>
          {!isSupervisor && (
            <p className="text-sm text-muted-foreground">
              {t('inventory.totalValue')}:{' '}
              <span className="font-semibold text-foreground tabular-nums">
                {formatINR(totalStockValuePaise)}
              </span>
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild size="sm">
            <Link to="/inventory/purchase">
              <ShoppingCart className="h-4 w-4" />
              {t('inventory.buyStock')}
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link to="/inventory/movements">
              <ArrowLeftRight className="h-4 w-4" />
              {t('nav.stockMovements')}
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link to="/inventory/items">
              <Package className="h-4 w-4" />
              {t('inventory.itemsTitle')}
            </Link>
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b pb-px">
        <button
          type="button"
          onClick={() => setTab('stock')}
          className={cn(
            'cursor-pointer border-b-2 px-3 py-2 text-sm font-medium',
            tab === 'stock'
              ? 'border-primary text-primary'
              : 'border-transparent text-muted-foreground hover:text-foreground',
          )}
        >
          {t('inventory.overview')}
        </button>
        <button
          type="button"
          onClick={() => setTab('reorder')}
          className={cn(
            'cursor-pointer border-b-2 px-3 py-2 text-sm font-medium',
            tab === 'reorder'
              ? 'border-primary text-primary'
              : 'border-transparent text-muted-foreground hover:text-foreground',
          )}
        >
          {t('inventory.reorderList')} ({reorderRows.length})
        </button>
      </div>

      {balanceQuery.isLoading ? (
        <div className="space-y-2">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-14 animate-pulse rounded-md border bg-muted/40" />
          ))}
        </div>
      ) : balanceQuery.isError ? (
        <Card>
          <CardContent className="flex items-center justify-between p-4 text-sm text-destructive">
            <span>
              {balanceQuery.error instanceof Error
                ? balanceQuery.error.message
                : t('common.loadError')}
            </span>
            <Button type="button" variant="outline" size="sm" onClick={() => void balanceQuery.refetch()}>
              <RefreshCw className="h-3.5 w-3.5" />
              {t('common.retry')}
            </Button>
          </CardContent>
        </Card>
      ) : tab === 'stock' ? (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('inventory.searchItems')}
              className="h-9 w-full sm:w-64"
            />
            <select
              aria-label={t('inventory.kind')}
              value={kindFilter}
              onChange={(e) => setKindFilter(e.target.value as 'all' | ItemKind)}
              className="h-9 rounded-md border border-input bg-background px-2.5 text-sm"
            >
              <option value="all">{t('inventory.allKinds')}</option>
              <option value="storable">{t('inventory.kinds.storable')}</option>
              <option value="perishable">{t('inventory.kinds.perishable')}</option>
            </select>
            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="h-4 w-4 accent-primary"
                checked={lowOnly}
                onChange={(e) => setLowOnly(e.target.checked)}
              />
              {t('inventory.lowStockOnly')}
            </label>
          </div>

          {filtered.length === 0 ? (
            <Card>
              <CardContent className="p-6 text-center text-sm text-muted-foreground">
                {t('inventory.noItems')}
              </CardContent>
            </Card>
          ) : (
            <Card>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="border-b bg-muted/40 text-left text-xs text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2.5">{t('common.name')}</th>
                      <th className="px-3 py-2.5">{t('inventory.kind')}</th>
                      <th className="px-3 py-2.5 text-right">{t('inventory.balance')}</th>
                      <th className="px-3 py-2.5 text-right">{t('inventory.minStock')}</th>
                      {!isSupervisor && (
                        <>
                          <th className="px-3 py-2.5 text-right">{t('inventory.avgPrice')}</th>
                          <th className="px-3 py-2.5 text-right">{t('inventory.stockValue')}</th>
                        </>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {filtered.map((b) => {
                      const val = valueByItem.get(b.item_id);
                      return (
                        <tr key={b.item_id} className="hover:bg-muted/30">
                          <td className="px-3 py-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <Link
                                to={`/inventory/items/${b.item_id}`}
                                className="font-medium text-primary hover:underline"
                              >
                                {displayName(b, i18n.language)}
                              </Link>
                              {b.low_stock && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-medium text-rose-800">
                                  <AlertTriangle className="h-3 w-3" />
                                  {t('inventory.lowStock')}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-3 py-2">{t(ITEM_KIND_KEY[b.kind])}</td>
                          <td className="px-3 py-2 text-right font-semibold tabular-nums">
                            {b.balance} {b.unit}
                          </td>
                          <td className="px-3 py-2 text-right text-muted-foreground tabular-nums">
                            {b.min_stock} {b.unit}
                          </td>
                          {!isSupervisor && (
                            <>
                              <td className="px-3 py-2 text-right tabular-nums">
                                {val ? formatINR(val.avg) : '—'}
                              </td>
                              <td className="px-3 py-2 text-right font-semibold tabular-nums">
                                {val ? formatINR(val.val) : '—'}
                              </td>
                            </>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </>
      ) : (
        <div className="space-y-3">
          {reorderRows.length > 0 && (
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" size="sm" onClick={handleExportReorder}>
                <Download className="h-4 w-4" />
                {t('reports.exportExcel')}
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={handleWhatsAppReorder}>
                <Share2 className="h-4 w-4" />
                {t('inventory.shareWhatsapp')}
              </Button>
            </div>
          )}

          {reorderRows.length === 0 ? (
            <Card>
              <CardContent className="p-6 text-center text-sm text-muted-foreground">
                {t('inventory.noReorder')}
              </CardContent>
            </Card>
          ) : (
            <Card>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="border-b bg-muted/40 text-left text-xs text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2.5">{t('common.name')}</th>
                      <th className="px-3 py-2.5 text-right">{t('inventory.balance')}</th>
                      <th className="px-3 py-2.5 text-right">{t('inventory.minStock')}</th>
                      <th className="px-3 py-2.5 text-right">{t('inventory.suggestedQty')}</th>
                      {!isSupervisor && (
                        <>
                          <th className="px-3 py-2.5">{t('inventory.lastVendor')}</th>
                          <th className="px-3 py-2.5 text-right">{t('inventory.lastPrice')}</th>
                        </>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {reorderRows.map((r) => (
                      <tr key={r.item_id} className="hover:bg-muted/30">
                        <td className="px-3 py-2 font-medium">
                          <Link
                            to={`/inventory/items/${r.item_id}`}
                            className="text-primary hover:underline"
                          >
                            {r.name_en}
                          </Link>
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums">
                          {r.balance} {r.unit}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums">
                          {r.min_stock} {r.unit}
                        </td>
                        <td className="px-3 py-2 text-right font-semibold text-rose-700 tabular-nums">
                          {r.suggested} {r.unit}
                        </td>
                        {!isSupervisor && (
                          <>
                            <td className="px-3 py-2">{r.last?.vendor ?? '—'}</td>
                            <td className="px-3 py-2 text-right tabular-nums">
                              {r.last ? formatINR(r.last.pricePaise) : '—'}
                            </td>
                          </>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
