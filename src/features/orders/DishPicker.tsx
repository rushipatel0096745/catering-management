import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Input } from '@/components/ui/input';
import type { Dish } from '@/types/database';

interface DishPickerProps {
  dishes: Dish[];
  dishId: string | null;
  dishName: string;
  isCustom: boolean;
  disabled?: boolean;
  onSelectDish: (dish: Dish | null) => void;
  onToggleCustom: (custom: boolean) => void;
  onCustomNameChange: (name: string) => void;
}

export function DishPicker({
  dishes,
  dishId,
  dishName,
  isCustom,
  disabled = false,
  onSelectDish,
  onToggleCustom,
  onCustomNameChange,
}: DishPickerProps) {
  const { t } = useTranslation();
  const [filter, setFilter] = useState('');

  const filteredDishes = useMemo(() => {
    const q = filter.trim().toLowerCase();
    return dishes.filter((d) => {
      if (d.id === dishId) return true;
      if (!d.active) return false;
      if (!q) return true;
      return (
        d.name_en.toLowerCase().includes(q) ||
        (d.name_gu?.toLowerCase().includes(q) ?? false) ||
        (d.name_hi?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [dishes, dishId, filter]);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-muted-foreground">
          {t('orders.form.dish')}
        </span>
        <label className="flex items-center gap-1.5 text-xs font-medium cursor-pointer">
          <input
            type="checkbox"
            className="h-3.5 w-3.5 rounded border-input accent-primary"
            checked={isCustom}
            disabled={disabled}
            onChange={(e) => onToggleCustom(e.target.checked)}
          />
          {t('orders.form.customDish')}
        </label>
      </div>

      {isCustom ? (
        <Input
          value={dishName}
          disabled={disabled}
          placeholder={t('orders.form.customDishName')}
          onChange={(e) => onCustomNameChange(e.target.value)}
        />
      ) : (
        <div className="space-y-1.5">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={filter}
              disabled={disabled}
              placeholder={t('orders.form.searchDish')}
              onChange={(e) => setFilter(e.target.value)}
              className="h-9 pl-8 text-xs"
            />
          </div>
          <select
            aria-label={t('orders.form.dish')}
            value={dishId ?? ''}
            disabled={disabled}
            onChange={(e) => {
              const found = dishes.find((d) => d.id === e.target.value) ?? null;
              onSelectDish(found);
            }}
            className="flex h-11 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <option value="">{t('orders.form.selectDish')}</option>
            {filteredDishes.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name_en}
                {d.name_gu ? ` (${d.name_gu})` : ''}
              </option>
            ))}
          </select>
        </div>
      )}
    </div>
  );
}
