import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Check, GripVertical, Plus, Search, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { Dish } from '@/types/database';

export type PlateIncludeFormValue = {
  dish_id: string | null;
  dish_name: string;
  note: string;
};

interface PlateIncludesPickerProps {
  dishes: Dish[];
  includes: PlateIncludeFormValue[];
  disabled?: boolean;
  onChange: (next: PlateIncludeFormValue[]) => void;
}

export function PlateIncludesPicker({
  dishes,
  includes,
  disabled = false,
  onChange,
}: PlateIncludesPickerProps) {
  const { t } = useTranslation();
  const [search, setSearch] = useState('');
  const [customName, setCustomName] = useState('');
  const [dragIdx, setDragIdx] = useState<number | null>(null);

  const dishMap = useMemo(() => new Map(dishes.map((d) => [d.id, d])), [dishes]);
  const selectedDishIds = useMemo(
    () => new Set(includes.map((i) => i.dish_id).filter(Boolean) as string[]),
    [includes],
  );

  const filteredActiveDishes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return dishes.filter((d) => {
      if (!d.active) return false;
      if (!q) return true;
      return (
        d.name_en.toLowerCase().includes(q) ||
        (d.name_gu?.toLowerCase().includes(q) ?? false) ||
        (d.name_hi?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [dishes, search]);

  const toggleMasterDish = (dish: Dish) => {
    if (disabled) return;
    if (selectedDishIds.has(dish.id)) {
      onChange(includes.filter((item) => item.dish_id !== dish.id));
    } else {
      onChange([...includes, { dish_id: dish.id, dish_name: '', note: '' }]);
    }
  };

  const addCustomDish = () => {
    const trimmed = customName.trim();
    if (!trimmed || disabled) return;
    onChange([...includes, { dish_id: null, dish_name: trimmed, note: '' }]);
    setCustomName('');
  };

  const removeAt = (idx: number) => {
    if (disabled) return;
    onChange(includes.filter((_, i) => i !== idx));
  };

  const move = (from: number, to: number) => {
    if (disabled || to < 0 || to >= includes.length || from === to) return;
    const next = [...includes];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    onChange(next);
  };

  const labelForInclude = (item: PlateIncludeFormValue) => {
    if (item.dish_id) {
      const d = dishMap.get(item.dish_id);
      if (d) return d.name_gu ? `${d.name_en} (${d.name_gu})` : d.name_en;
    }
    return item.dish_name || '—';
  };

  return (
    <div className="space-y-3 rounded-md border border-dashed bg-muted/20 p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-foreground">
          {t('orders.form.plateIncludes')}
        </span>
        <span className="text-xs text-muted-foreground tabular-nums">
          {includes.length}
        </span>
      </div>

      {/* Selected chips (removable & reorderable) */}
      {includes.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {includes.map((item, idx) => (
            <div
              key={`${item.dish_id ?? item.dish_name}-${idx}`}
              draggable={!disabled}
              onDragStart={() => setDragIdx(idx)}
              onDragOver={(e) => {
                if (dragIdx !== null) e.preventDefault();
              }}
              onDrop={() => {
                if (dragIdx !== null) {
                  move(dragIdx, idx);
                  setDragIdx(null);
                }
              }}
              onDragEnd={() => setDragIdx(null)}
              className="flex max-w-full items-center gap-1 rounded-md border bg-background px-2 py-1 text-xs shadow-xs"
            >
              <GripVertical className="hidden h-3.5 w-3.5 shrink-0 cursor-grab text-muted-foreground sm:inline" />
              <span className="truncate font-medium">{labelForInclude(item)}</span>
              <div className="flex shrink-0 items-center">
                <button
                  type="button"
                  disabled={disabled || idx === 0}
                  onClick={() => move(idx, idx - 1)}
                  aria-label={t('orders.form.moveUp')}
                  className="rounded p-0.5 text-muted-foreground hover:bg-muted disabled:opacity-30 cursor-pointer"
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  disabled={disabled || idx === includes.length - 1}
                  onClick={() => move(idx, idx + 1)}
                  aria-label={t('orders.form.moveDown')}
                  className="rounded p-0.5 text-muted-foreground hover:bg-muted disabled:opacity-30 cursor-pointer"
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => removeAt(idx)}
                  aria-label={t('common.delete')}
                  className="rounded p-0.5 text-destructive hover:bg-destructive/10 disabled:opacity-30 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Searchable multi-select of active dishes */}
      <div className="space-y-1.5">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            disabled={disabled}
            placeholder={t('orders.form.searchIncludeDish')}
            onChange={(e) => setSearch(e.target.value)}
            className="h-9 pl-8 text-xs"
          />
        </div>

        <div className="max-h-36 overflow-y-auto rounded-md border bg-background divide-y">
          {filteredActiveDishes.length === 0 ? (
            <p className="p-2 text-xs text-muted-foreground">{t('common.noResults')}</p>
          ) : (
            filteredActiveDishes.map((d) => {
              const selected = selectedDishIds.has(d.id);
              return (
                <button
                  key={d.id}
                  type="button"
                  disabled={disabled}
                  onClick={() => toggleMasterDish(d)}
                  className="flex w-full items-center justify-between gap-2 px-2.5 py-2 text-left text-xs hover:bg-muted/60 cursor-pointer"
                >
                  <span className="truncate">
                    {d.name_en}
                    {d.name_gu ? ` (${d.name_gu})` : ''}
                  </span>
                  {selected && <Check className="h-3.5 w-3.5 shrink-0 text-primary" />}
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Add custom dish */}
      <div className="flex gap-2">
        <Input
          value={customName}
          disabled={disabled}
          placeholder={t('orders.form.addCustomIncludePlaceholder')}
          onChange={(e) => setCustomName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              addCustomDish();
            }
          }}
          className="h-9 text-xs"
        />
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={disabled || !customName.trim()}
          onClick={addCustomDish}
          className="h-9 shrink-0"
        >
          <Plus className="h-3.5 w-3.5" />
          {t('orders.form.addCustomInclude')}
        </Button>
      </div>
    </div>
  );
}
