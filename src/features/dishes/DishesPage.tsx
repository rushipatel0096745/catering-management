import { useMemo, useState } from 'react';
import { Pencil, Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { DataTable, type DataTableColumn } from '@/components/common/DataTable';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/features/auth/useAuth';
import { displayName } from '@/lib/format';
import { formatINR } from '@/lib/money';
import { cn } from '@/lib/utils';
import type { Dish } from '@/types/database';
import { DishFormDialog } from './DishFormDialog';
import { useDishesList } from './useDishes';

export function DishesPage() {
  const { t, i18n } = useTranslation();
  const role = useAuth((s) => s.profile?.role);
  const canEdit = role === 'owner' || role === 'manager';

  const { data = [], isLoading, isError, error, refetch } = useDishesList();
  const [search, setSearch] = useState('');
  const [showInactive, setShowInactive] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Dish | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.filter((dish) => {
      if (!showInactive && !dish.active) return false;
      if (!q) return true;
      return (
        dish.name_en.toLowerCase().includes(q) ||
        (dish.name_gu?.toLowerCase().includes(q) ?? false) ||
        (dish.name_hi?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [data, search, showInactive]);

  const openAdd = () => {
    setEditing(null);
    setDialogOpen(true);
  };

  const openEdit = (dish: Dish) => {
    setEditing(dish);
    setDialogOpen(true);
  };

  const columns: DataTableColumn<Dish>[] = [
    {
      key: 'name',
      header: t('dishes.nameEn'),
      cell: (dish) => (
        <div>
          <Link to={`/dishes/${dish.id}`} className="font-medium text-primary hover:underline">
            {displayName(dish, i18n.language)}
          </Link>
          {dish.name_gu && (
            <p className="text-xs text-muted-foreground">{dish.name_gu}</p>
          )}
        </div>
      ),
    },
    {
      key: 'price',
      header: t('dishes.defaultPrice'),
      className: 'text-right tabular-nums',
      cell: (dish) => formatINR(dish.default_price_paise),
    },
    {
      key: 'uchak',
      header: t('dishes.defaultUchakRate'),
      className: 'text-right tabular-nums',
      cell: (dish) => formatINR(dish.default_uchak_rate_paise),
    },
    {
      key: 'status',
      header: t('common.status'),
      cell: (dish) => (
        <span
          className={cn(
            'inline-flex rounded-full px-2 py-0.5 text-xs font-medium',
            dish.active
              ? 'bg-emerald-100 text-emerald-800'
              : 'bg-muted text-muted-foreground',
          )}
        >
          {dish.active ? t('common.active') : t('common.inactive')}
        </span>
      ),
    },
    ...(canEdit
      ? [
          {
            key: 'actions',
            header: t('common.actions'),
            className: 'text-right',
            cell: (dish: Dish) => (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => openEdit(dish)}
              >
                <Pencil className="h-3.5 w-3.5" />
                {t('common.edit')}
              </Button>
            ),
          },
        ]
      : []),
  ];

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-2xl font-bold tracking-tight">{t('dishes.title')}</h1>
        {canEdit && (
          <Button type="button" onClick={openAdd}>
            <Plus className="h-4 w-4" />
            {t('dishes.addDish')}
          </Button>
        )}
      </div>

      <DataTable
        data={filtered}
        columns={columns}
        getRowId={(d) => d.id}
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder={t('dishes.searchPlaceholder')}
        isLoading={isLoading}
        isError={isError}
        errorMessage={error instanceof Error ? error.message : undefined}
        onRetry={() => void refetch()}
        emptyTitle={t('dishes.empty')}
        toolbar={
          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <input
              type="checkbox"
              className="h-4 w-4 rounded border-input accent-primary"
              checked={showInactive}
              onChange={(e) => setShowInactive(e.target.checked)}
            />
            {t('common.showInactive')}
          </label>
        }
      />

      {canEdit && (
        <DishFormDialog open={dialogOpen} onOpenChange={setDialogOpen} dish={editing} />
      )}
    </div>
  );
}
