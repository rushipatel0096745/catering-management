import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, ArrowLeft, Copy, Pencil, Plus, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';
import { FormDialog } from '@/components/common/FormDialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/features/auth/useAuth';
import { inventoryKeys, useItemsList, useStockValue } from '@/features/inventory/useInventory';
import { useCrudMutation } from '@/hooks/useCrudMutation';
import { formatINR } from '@/lib/money';
import { supabase } from '@/lib/supabase';
import type { Recipe } from '@/types/database';
import { useDishesList } from './useDishes';

interface RecipeWithItem extends Recipe {
  items?: { name_en: string; unit: string } | null;
}

export function DishDetailPage() {
  const { t } = useTranslation();
  const { id } = useParams<{ id: string }>();
  const role = useAuth((s) => s.profile?.role);
  const canEdit = role === 'owner' || role === 'manager';

  const { data: dishes = [] } = useDishesList();
  const dish = useMemo(() => dishes.find((d) => d.id === id), [dishes, id]);
  const { data: items = [] } = useItemsList();
  const { data: stockValues = [] } = useStockValue(true);

  const avgCostByItem = useMemo(
    () => new Map(stockValues.map((v) => [v.item_id, v.avg_cost_paise])),
    [stockValues],
  );

  const { data: recipes = [], isLoading } = useQuery({
    queryKey: inventoryKeys.recipes(id ?? ''),
    enabled: Boolean(id),
    queryFn: async (): Promise<RecipeWithItem[]> => {
      if (!id) return [];
      const { data, error } = await supabase
        .from('recipes')
        .select('*, items:item_id(name_en, unit)')
        .eq('dish_id', id);
      if (error) throw error;
      return (data ?? []) as unknown as RecipeWithItem[];
    },
  });

  const upsertRecipe = useCrudMutation({
    mutationFn: async (payload: { dish_id: string; item_id: string; qty_per_100: number }) => {
      const { error } = await supabase
        .from('recipes')
        .upsert(payload, { onConflict: 'dish_id,item_id' });
      if (error) throw error;
    },
    invalidateKeys: [inventoryKeys.recipes(id ?? '')],
  });

  const deleteRecipe = useCrudMutation({
    mutationFn: async (recipeId: string) => {
      const { error } = await supabase.from('recipes').delete().eq('id', recipeId);
      if (error) throw error;
    },
    invalidateKeys: [inventoryKeys.recipes(id ?? '')],
  });

  const copyRecipe = useCrudMutation({
    mutationFn: async (sourceDishId: string) => {
      if (!id) return;
      const { data: srcRows, error } = await supabase
        .from('recipes')
        .select('item_id, qty_per_100')
        .eq('dish_id', sourceDishId);
      if (error) throw error;
      if (!srcRows || srcRows.length === 0) return;
      const { error: upErr } = await supabase.from('recipes').upsert(
        srcRows.map((r) => ({ dish_id: id, item_id: r.item_id, qty_per_100: r.qty_per_100 })),
        { onConflict: 'dish_id,item_id' },
      );
      if (upErr) throw upErr;
    },
    invalidateKeys: [inventoryKeys.recipes(id ?? '')],
  });

  const [dialogOpen, setDialogOpen] = useState(false);
  const [itemId, setItemId] = useState('');
  const [qty, setQty] = useState('');
  const [copyOpen, setCopyOpen] = useState(false);
  const [sourceDishId, setSourceDishId] = useState('');

  const openAdd = () => {
    const active = items.filter((i) => i.active);
    setItemId(active[0]?.id ?? '');
    setQty('');
    setDialogOpen(true);
  };

  const openEdit = (r: RecipeWithItem) => {
    setItemId(r.item_id);
    setQty(String(r.qty_per_100));
    setDialogOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id || !itemId) return;
    const q = Number(qty);
    if (!Number.isFinite(q) || q <= 0) return;
    await upsertRecipe.mutateAsync({ dish_id: id, item_id: itemId, qty_per_100: q });
    setDialogOpen(false);
  };

  const { totalCostPaise, hasMissingPrice } = useMemo(() => {
    let total = 0;
    let missing = false;
    for (const r of recipes) {
      const avg = avgCostByItem.get(r.item_id) ?? 0;
      if (avg === 0) missing = true;
      total += Math.round(Number(r.qty_per_100) * avg);
    }
    return { totalCostPaise: total, hasMissingPrice: missing };
  }, [recipes, avgCostByItem]);

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Button asChild variant="ghost" size="icon">
            <Link to="/dishes" aria-label={t('common.back')}>
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">{dish?.name_en ?? t('nav.dishDetail')}</h1>
            {(dish?.name_gu || dish?.name_hi) && (
              <p className="text-xs text-muted-foreground">
                {[dish?.name_gu, dish?.name_hi].filter(Boolean).join(' · ')}
              </p>
            )}
          </div>
        </div>
        {canEdit && (
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                const other = dishes.find((d) => d.id !== id);
                setSourceDishId(other?.id ?? '');
                setCopyOpen(true);
              }}
            >
              <Copy className="h-4 w-4" />
              {t('dishes.copyRecipe')}
            </Button>
            <Button type="button" size="sm" onClick={openAdd}>
              <Plus className="h-4 w-4" />
              {t('dishes.addIngredient')}
            </Button>
          </div>
        )}
      </div>

      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 space-y-0">
          <CardTitle className="text-base">{t('dishes.recipePer100')}</CardTitle>
          <div className="text-sm">
            <span className="text-muted-foreground">{t('dishes.estCostPer100')}: </span>
            <strong className="tabular-nums">{formatINR(totalCostPaise)}</strong>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {hasMissingPrice && (
            <p className="flex items-center gap-1.5 text-xs text-amber-700">
              <AlertTriangle className="h-3.5 w-3.5" />
              {t('dishes.missingPriceWarning')}
            </p>
          )}

          {isLoading ? (
            <div className="h-20 animate-pulse rounded bg-muted/40" />
          ) : recipes.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t('dishes.noRecipe')}</p>
          ) : (
            <div className="divide-y">
              {recipes.map((r) => {
                const avg = avgCostByItem.get(r.item_id) ?? 0;
                const lineCost = Math.round(Number(r.qty_per_100) * avg);
                return (
                  <div key={r.id} className="flex items-center justify-between gap-2 py-2.5 text-sm">
                    <div>
                      <p className="font-medium">{r.items?.name_en ?? '—'}</p>
                      <p className="text-xs text-muted-foreground tabular-nums">
                        {r.qty_per_100} {r.items?.unit ?? ''}
                        {avg === 0 ? ` · ${t('inventory.noPriceYet')}` : ` · ${formatINR(lineCost)}`}
                      </p>
                    </div>
                    {canEdit && (
                      <div className="flex items-center gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          onClick={() => openEdit(r)}
                          aria-label={t('common.edit')}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-destructive"
                          onClick={() => void deleteRecipe.mutateAsync(r.id)}
                          aria-label={t('common.delete')}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <FormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        title={t('dishes.addIngredient')}
      >
        <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium">{t('inventory.item')}</label>
            <select
              value={itemId}
              onChange={(e) => setItemId(e.target.value)}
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
          <div>
            <label className="mb-1 block text-sm font-medium">{t('dishes.qtyPer100')}</label>
            <Input
              type="number"
              step="any"
              min="0.001"
              value={qty}
              onChange={(e) => setQty(e.target.value)}
              required
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" disabled={upsertRecipe.isPending}>
              {t('common.save')}
            </Button>
          </div>
        </form>
      </FormDialog>

      <FormDialog
        open={copyOpen}
        onOpenChange={setCopyOpen}
        title={t('dishes.copyRecipe')}
      >
        <div className="space-y-4">
          <select
            value={sourceDishId}
            onChange={(e) => setSourceDishId(e.target.value)}
            className="h-10 w-full rounded-md border border-input bg-background px-2.5 text-sm"
          >
            {dishes
              .filter((d) => d.id !== id)
              .map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name_en}
                </option>
              ))}
          </select>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setCopyOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button
              type="button"
              disabled={!sourceDishId || copyRecipe.isPending}
              onClick={() =>
                void copyRecipe.mutateAsync(sourceDishId).then(() => setCopyOpen(false))
              }
            >
              {t('common.confirm')}
            </Button>
          </div>
        </div>
      </FormDialog>
    </div>
  );
}
