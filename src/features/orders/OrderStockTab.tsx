import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Download,
  Share2,
  ShoppingCart,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useAuth } from '@/features/auth/useAuth';
import { useEventEquipmentOut } from '@/features/equipment/useEquipment';
import {
  calcToBuyQty,
  calcVariancePct,
  getVarianceBand,
} from '@/features/inventory/estimateUtils';
import { useStockBalance } from '@/features/inventory/useInventory';
import { exportRowsToExcel } from '@/features/reports/exportExcel';
import { formatINR } from '@/lib/money';
import { supabase } from '@/lib/supabase';
import { cn } from '@/lib/utils';
import type { EventIngredientCompare } from '@/types/database';

interface OrderStockTabProps {
  eventId: string;
}

export function OrderStockTab({ eventId }: OrderStockTabProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const role = useAuth((s) => s.profile?.role);
  const isSupervisor = role === 'supervisor';

  const compareQuery = useQuery({
    queryKey: ['orders', eventId, 'ingredient_compare'],
    queryFn: async (): Promise<EventIngredientCompare[]> => {
      const { data, error } = await supabase
        .from('event_ingredient_compare')
        .select('*')
        .eq('event_id', eventId)
        .order('name_en', { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
  });

  const { data: balances = [] } = useStockBalance();
  const equipOutQuery = useEventEquipmentOut(eventId);

  const balanceByItem = useMemo(
    () => new Map(balances.map((b) => [b.item_id, Number(b.balance)])),
    [balances],
  );

  const shoppingRows = useMemo(() => {
    return (compareQuery.data ?? [])
      .filter((r) => Number(r.planned_qty) > 0)
      .map((r) => {
        const planned = Number(r.planned_qty);
        const issued = Number(r.issued_qty);
        const remainingNeeded = Math.max(0, Number((planned - issued).toFixed(4)));
        const stock = balanceByItem.get(r.item_id) ?? 0;
        const toBuy = calcToBuyQty(planned, issued, stock);
        return { ...r, remainingNeeded, stock, toBuy };
      });
  }, [compareQuery.data, balanceByItem]);

  const toBuyRows = useMemo(
    () => shoppingRows.filter((r) => r.toBuy > 0),
    [shoppingRows],
  );

  const handleExportShopping = () => {
    exportRowsToExcel(
      `shopping-list-${eventId.slice(0, 8)}.xlsx`,
      'Shopping List',
      shoppingRows.map((r) => ({
        Item: r.name_en,
        Unit: r.unit,
        'Needed (Planned - Issued)': r.remainingNeeded,
        'In Stock': r.stock,
        'To Buy': r.toBuy,
      })),
    );
  };

  const handleWhatsAppShopping = () => {
    const lines = toBuyRows.map((r) => `• ${r.name_en}: ${r.toBuy} ${r.unit}`);
    const text = `${t('orders.stock.shoppingList')}:\n${lines.join('\n')}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
  };

  const handleCreatePurchase = () => {
    navigate('/inventory/purchase', {
      state: {
        eventId,
        lines: toBuyRows.map((r) => ({ item_id: r.item_id, qty: r.toBuy })),
      },
    });
  };

  const compareRows = compareQuery.data ?? [];
  const equipRows = equipOutQuery.data ?? [];

  return (
    <div className="space-y-4">
      {/* 1. Ingredients plan vs actual */}
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 space-y-0">
          <CardTitle className="text-base">{t('orders.stock.ingredientsPlan')}</CardTitle>
          <Button asChild size="sm" variant="outline">
            <Link to={`/inventory/movements?action=issue&eventId=${eventId}`}>
              <ArrowUpRight className="h-4 w-4" />
              {t('inventory.issueStock')}
            </Link>
          </Button>
        </CardHeader>
        <CardContent>
          {compareQuery.isLoading ? (
            <div className="h-20 animate-pulse rounded bg-muted/40" />
          ) : compareRows.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t('orders.stock.noRecipesEmpty')}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b bg-muted/40 text-left text-xs text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2">{t('inventory.item')}</th>
                    <th className="px-3 py-2 text-right">{t('orders.stock.planned')}</th>
                    <th className="px-3 py-2 text-right">{t('orders.stock.issued')}</th>
                    <th className="px-3 py-2 text-right">{t('orders.stock.wasted')}</th>
                    <th className="px-3 py-2 text-right">{t('orders.stock.variance')}</th>
                    {!isSupervisor && (
                      <th className="px-3 py-2 text-right">{t('orders.stock.cost')}</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {compareRows.map((r) => {
                    const planned = Number(r.planned_qty);
                    const variance = Number(r.variance_qty);
                    const pct = calcVariancePct(planned, variance);
                    const band = getVarianceBand(pct);
                    return (
                      <tr key={r.item_id}>
                        <td className="px-3 py-2 font-medium">{r.name_en}</td>
                        <td className="px-3 py-2 text-right tabular-nums">
                          {planned} {r.unit}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums">
                          {Number(r.issued_qty)} {r.unit}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums">
                          {Number(r.wasted_qty)} {r.unit}
                        </td>
                        <td
                          className={cn(
                            'px-3 py-2 text-right font-semibold tabular-nums',
                            band === 'red' && 'text-destructive',
                            band === 'amber' && 'text-amber-700',
                          )}
                        >
                          {variance > 0 ? `+${variance}` : variance} {r.unit}
                          {pct !== null ? ` (${pct.toFixed(1)}%)` : ' (—)'}
                        </td>
                        {!isSupervisor && (
                          <td className="px-3 py-2 text-right tabular-nums">
                            {formatINR(r.issued_cost_paise)}
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* 2. Shopping list */}
      {shoppingRows.length > 0 && (
        <Card>
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 space-y-0">
            <CardTitle className="text-base">{t('orders.stock.shoppingList')}</CardTitle>
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" size="sm" onClick={handleExportShopping}>
                <Download className="h-4 w-4" />
                {t('reports.exportExcel')}
              </Button>
              {toBuyRows.length > 0 && (
                <>
                  <Button type="button" variant="outline" size="sm" onClick={handleWhatsAppShopping}>
                    <Share2 className="h-4 w-4" />
                    {t('inventory.shareWhatsapp')}
                  </Button>
                  <Button type="button" size="sm" onClick={handleCreatePurchase}>
                    <ShoppingCart className="h-4 w-4" />
                    {t('orders.stock.createPurchase')}
                  </Button>
                </>
              )}
            </div>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b bg-muted/40 text-left text-xs text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2">{t('inventory.item')}</th>
                    <th className="px-3 py-2 text-right">{t('orders.stock.needed')}</th>
                    <th className="px-3 py-2 text-right">{t('inventory.balance')}</th>
                    <th className="px-3 py-2 text-right">{t('orders.stock.toBuy')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {shoppingRows.map((r) => (
                    <tr key={r.item_id}>
                      <td className="px-3 py-2 font-medium">{r.name_en}</td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        {r.remainingNeeded} {r.unit}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        {r.stock} {r.unit}
                      </td>
                      <td className="px-3 py-2 text-right font-semibold tabular-nums">
                        {r.toBuy} {r.unit}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* 3. Equipment */}
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 space-y-0">
          <CardTitle className="text-base">{t('nav.equipment')}</CardTitle>
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline" size="sm">
              <Link to={`/equipment?action=issue&eventId=${eventId}`}>
                <ArrowUpRight className="h-4 w-4" />
                {t('equipment.issue')}
              </Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link to={`/equipment?action=return&eventId=${eventId}`}>
                <ArrowDownLeft className="h-4 w-4" />
                {t('equipment.returnChecklist')}
              </Link>
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {equipOutQuery.isLoading ? (
            <div className="h-16 animate-pulse rounded bg-muted/40" />
          ) : equipRows.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t('equipment.noEventEquipment')}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b bg-muted/40 text-left text-xs text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2">{t('common.name')}</th>
                    <th className="px-3 py-2 text-right">{t('orders.stock.issued')}</th>
                    <th className="px-3 py-2 text-right">{t('inventory.moveTypes.return')}</th>
                    <th className="px-3 py-2 text-right">{t('equipment.lost')}</th>
                    <th className="px-3 py-2 text-right">{t('equipment.damaged')}</th>
                    <th className="px-3 py-2 text-right">{t('equipment.outstanding')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {equipRows.map((eq) => (
                    <tr key={eq.equipment_id}>
                      <td className="px-3 py-2 font-medium">{eq.name}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{eq.issued}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{eq.returned}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{eq.lost}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{eq.damaged}</td>
                      <td className="px-3 py-2 text-right font-semibold tabular-nums">
                        {eq.outstanding}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
