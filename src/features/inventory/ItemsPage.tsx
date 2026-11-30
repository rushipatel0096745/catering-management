import { useMemo, useState } from 'react';
import { Pencil, Plus, Scale, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { DataTable, type DataTableColumn } from '@/components/common/DataTable';
import { FormDialog } from '@/components/common/FormDialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/features/auth/useAuth';
import { useUnitsList } from '@/features/settings/useSettings';
import { displayName } from '@/lib/format';
import { ITEM_KIND_KEY } from '@/lib/i18nKeys';
import { cn } from '@/lib/utils';
import type { Item, ItemKind } from '@/types/database';
import {
  useAddItemConversion,
  useCreateItem,
  useDeleteItemConversion,
  useItemConversions,
  useItemsList,
  useUpdateItem,
} from './useInventory';

export function ItemsPage() {
  const { t, i18n } = useTranslation();
  const role = useAuth((s) => s.profile?.role);
  const canEdit = role === 'owner' || role === 'manager';

  const { data: items = [], isLoading, isError, error, refetch } = useItemsList();
  const { data: units = [] } = useUnitsList();
  const { data: allConversions = [] } = useItemConversions();

  const createItem = useCreateItem();
  const updateItem = useUpdateItem();
  const addConversion = useAddItemConversion();
  const deleteConversion = useDeleteItemConversion();

  const [search, setSearch] = useState('');
  const [kindFilter, setKindFilter] = useState<'all' | ItemKind>('all');
  const [showInactive, setShowInactive] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((it) => {
      if (!showInactive && !it.active) return false;
      if (kindFilter !== 'all' && it.kind !== kindFilter) return false;
      if (!q) return true;
      return (
        it.name_en.toLowerCase().includes(q) ||
        (it.name_gu?.toLowerCase().includes(q) ?? false) ||
        (it.name_hi?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [items, search, kindFilter, showInactive]);

  // Add/edit item dialog
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Item | null>(null);
  const [nameEn, setNameEn] = useState('');
  const [nameGu, setNameGu] = useState('');
  const [nameHi, setNameHi] = useState('');
  const [kind, setKind] = useState<ItemKind>('storable');
  const [unit, setUnit] = useState('kg');
  const [minStock, setMinStock] = useState('0');
  const [active, setActive] = useState(true);

  // Unit conversions dialog
  const [convItem, setConvItem] = useState<Item | null>(null);
  const [convUnit, setConvUnit] = useState('');
  const [convFactor, setConvFactor] = useState('');

  const itemConversions = useMemo(
    () => (convItem ? allConversions.filter((c) => c.item_id === convItem.id) : []),
    [allConversions, convItem],
  );

  const openAdd = () => {
    setEditing(null);
    setNameEn('');
    setNameGu('');
    setNameHi('');
    setKind('storable');
    setUnit(units[0]?.code ?? 'kg');
    setMinStock('0');
    setActive(true);
    setDialogOpen(true);
  };

  const openEdit = (item: Item) => {
    setEditing(item);
    setNameEn(item.name_en);
    setNameGu(item.name_gu ?? '');
    setNameHi(item.name_hi ?? '');
    setKind(item.kind);
    setUnit(item.unit);
    setMinStock(String(item.min_stock));
    setActive(item.active);
    setDialogOpen(true);
  };

  const handleSaveItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameEn.trim() || !unit) return;
    const min = Number(minStock);
    if (!Number.isFinite(min) || min < 0) return;

    const payload = {
      name_en: nameEn.trim(),
      name_gu: nameGu.trim() || null,
      name_hi: nameHi.trim() || null,
      kind,
      unit,
      min_stock: min,
      active,
    };
    if (editing) {
      await updateItem.mutateAsync({ id: editing.id, ...payload });
    } else {
      await createItem.mutateAsync(payload);
    }
    setDialogOpen(false);
  };

  const handleAddConversion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!convItem || !convUnit) return;
    const factor = Number(convFactor);
    if (!Number.isFinite(factor) || factor <= 0) return;
    await addConversion.mutateAsync({
      item_id: convItem.id,
      unit: convUnit,
      factor,
    });
    setConvFactor('');
  };

  const columns: DataTableColumn<Item>[] = [
    {
      key: 'name',
      header: t('common.name'),
      cell: (item) => (
        <div>
          <Link to={`/inventory/items/${item.id}`} className="font-medium text-primary hover:underline">
            {displayName(item, i18n.language)}
          </Link>
          {(item.name_gu || item.name_hi) && (
            <p className="text-xs text-muted-foreground">
              {[item.name_gu, item.name_hi].filter(Boolean).join(' · ')}
            </p>
          )}
        </div>
      ),
    },
    {
      key: 'kind',
      header: t('inventory.kind'),
      cell: (item) => t(ITEM_KIND_KEY[item.kind]),
    },
    {
      key: 'unit',
      header: t('inventory.baseUnit'),
      cell: (item) => item.unit,
    },
    {
      key: 'minStock',
      header: t('inventory.minStock'),
      className: 'text-right tabular-nums',
      cell: (item) => `${item.min_stock} ${item.unit}`,
    },
    {
      key: 'status',
      header: t('common.status'),
      cell: (item) => (
        <span
          className={cn(
            'inline-flex rounded-full px-2 py-0.5 text-xs font-medium',
            item.active ? 'bg-emerald-100 text-emerald-800' : 'bg-muted text-muted-foreground',
          )}
        >
          {item.active ? t('common.active') : t('common.inactive')}
        </span>
      ),
    },
    ...(canEdit
      ? [
          {
            key: 'actions',
            header: t('common.actions'),
            className: 'text-right',
            cell: (item: Item) => (
              <div className="inline-flex gap-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setConvItem(item);
                    setConvUnit(units.find((u) => u.code !== item.unit)?.code ?? item.unit);
                    setConvFactor('');
                  }}
                >
                  <Scale className="h-3.5 w-3.5" />
                  {t('inventory.unitsBtn')}
                </Button>
                <Button type="button" variant="ghost" size="sm" onClick={() => openEdit(item)}>
                  <Pencil className="h-3.5 w-3.5" />
                  {t('common.edit')}
                </Button>
              </div>
            ),
          },
        ]
      : []),
  ];

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Button asChild variant="outline" size="sm">
            <Link to="/inventory">{t('inventory.overview')}</Link>
          </Button>
          <h1 className="text-2xl font-bold tracking-tight">{t('inventory.itemsTitle')}</h1>
        </div>
        {canEdit && (
          <Button type="button" onClick={openAdd}>
            <Plus className="h-4 w-4" />
            {t('inventory.addItem')}
          </Button>
        )}
      </div>

      <DataTable
        data={filtered}
        columns={columns}
        getRowId={(i) => i.id}
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder={t('inventory.searchItems')}
        isLoading={isLoading}
        isError={isError}
        errorMessage={error instanceof Error ? error.message : undefined}
        onRetry={() => void refetch()}
        emptyTitle={t('inventory.noItems')}
        toolbar={
          <>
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
                checked={showInactive}
                onChange={(e) => setShowInactive(e.target.checked)}
              />
              {t('common.showInactive')}
            </label>
          </>
        }
      />

      {/* Add/edit item dialog */}
      <FormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        title={editing ? t('inventory.editItem') : t('inventory.addItem')}
      >
        <form onSubmit={(e) => void handleSaveItem(e)} className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium">{t('dishes.nameEn')} *</label>
            <Input value={nameEn} onChange={(e) => setNameEn(e.target.value)} required />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium">{t('dishes.nameGu')}</label>
              <Input value={nameGu} onChange={(e) => setNameGu(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">{t('dishes.nameHi')}</label>
              <Input value={nameHi} onChange={(e) => setNameHi(e.target.value)} />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-sm font-medium">{t('inventory.kind')}</label>
              <select
                value={kind}
                onChange={(e) => setKind(e.target.value as ItemKind)}
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="storable">{t('inventory.kinds.storable')}</option>
                <option value="perishable">{t('inventory.kinds.perishable')}</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">{t('inventory.baseUnit')}</label>
              <select
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                required
              >
                {units.map((u) => (
                  <option key={u.code} value={u.code}>
                    {u.code} ({u.name})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">{t('inventory.minStock')}</label>
              <Input
                type="number"
                step="any"
                min="0"
                value={minStock}
                onChange={(e) => setMinStock(e.target.value)}
              />
            </div>
          </div>
          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="h-4 w-4 accent-primary"
              checked={active}
              onChange={(e) => setActive(e.target.checked)}
            />
            {t('common.active')}
          </label>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" disabled={createItem.isPending || updateItem.isPending}>
              {t('common.save')}
            </Button>
          </div>
        </form>
      </FormDialog>

      {/* Unit conversions dialog */}
      <FormDialog
        open={Boolean(convItem)}
        onOpenChange={(open) => {
          if (!open) setConvItem(null);
        }}
        title={convItem ? `${convItem.name_en} — ${t('inventory.unitConversions')}` : ''}
      >
        {convItem && (
          <div className="space-y-4">
            <p className="text-xs text-muted-foreground">
              {t('inventory.baseUnitHint', { unit: convItem.unit })}
            </p>

            <div className="divide-y rounded-md border">
              {itemConversions.length === 0 ? (
                <p className="p-3 text-sm text-muted-foreground">{t('inventory.noConversions')}</p>
              ) : (
                itemConversions.map((c) => (
                  <div key={c.id} className="flex items-center justify-between px-3 py-2 text-sm">
                    <span>
                      1 <strong>{c.unit}</strong> = {c.factor} {convItem.unit}
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-destructive"
                      onClick={() => void deleteConversion.mutateAsync(c.id)}
                      aria-label={t('common.delete')}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                ))
              )}
            </div>

            <form onSubmit={(e) => void handleAddConversion(e)} className="flex flex-wrap gap-2">
              <select
                value={convUnit}
                onChange={(e) => setConvUnit(e.target.value)}
                className="h-9 rounded-md border border-input bg-background px-2.5 text-sm"
              >
                {units
                  .filter((u) => u.code !== convItem.unit)
                  .map((u) => (
                    <option key={u.code} value={u.code}>
                      {u.code}
                    </option>
                  ))}
              </select>
              <Input
                type="number"
                step="any"
                min="0.0001"
                placeholder={t('inventory.factorPlaceholder', { unit: convItem.unit })}
                value={convFactor}
                onChange={(e) => setConvFactor(e.target.value)}
                className="h-9 flex-1"
                required
              />
              <Button type="submit" size="sm" disabled={addConversion.isPending}>
                <Plus className="h-4 w-4" />
                {t('common.add')}
              </Button>
            </form>
          </div>
        )}
      </FormDialog>
    </div>
  );
}
