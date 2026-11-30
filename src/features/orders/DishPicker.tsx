import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Combobox } from '@/components/common/Combobox';
import { Input } from '@/components/ui/input';
import { displayName } from '@/lib/format';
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
  const { t, i18n } = useTranslation();

  const options = useMemo(
    () =>
      dishes
        .filter((d) => d.active || d.id === dishId)
        .map((d) => ({
          value: d.id,
          label: displayName(d, i18n.language),
          searchText: [d.name_en, d.name_gu, d.name_hi].filter(Boolean).join(' '),
        })),
    [dishes, dishId, i18n.language],
  );

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-muted-foreground">
          {t('orders.form.dish')}
        </span>
        <label className="flex cursor-pointer items-center gap-1.5 text-xs font-medium">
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
        <Combobox
          aria-label={t('orders.form.dish')}
          options={options}
          value={dishId}
          disabled={disabled}
          placeholder={t('orders.form.selectDish')}
          searchPlaceholder={t('orders.form.searchDish')}
          onChange={(val) => {
            const found = dishes.find((d) => d.id === val) ?? null;
            onSelectDish(found);
          }}
        />
      )}
    </div>
  );
}
