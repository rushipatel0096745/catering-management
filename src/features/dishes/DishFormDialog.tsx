import { useEffect, useMemo } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2 } from 'lucide-react';
import { z } from 'zod';
import { FormDialog } from '@/components/common/FormDialog';
import { MoneyInput } from '@/components/common/MoneyInput';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { Dish } from '@/types/database';
import { useCreateDish, useUpdateDish } from './useDishes';

type DishFormValues = {
  name_en: string;
  name_gu: string;
  name_hi: string;
  default_price_paise: number | null;
  default_uchak_rate_paise: number | null;
  active: boolean;
};

interface DishFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  dish: Dish | null;
}

export function DishFormDialog({ open, onOpenChange, dish }: DishFormDialogProps) {
  const { t } = useTranslation();
  const createDish = useCreateDish();
  const updateDish = useUpdateDish();

  const schema = useMemo(
    () =>
      z.object({
        name_en: z.string().trim().min(1, t('common.required')),
        name_gu: z.string(),
        name_hi: z.string(),
        default_price_paise: z.number().int().min(0).nullable(),
        default_uchak_rate_paise: z.number().int().min(0).nullable(),
        active: z.boolean(),
      }),
    [t],
  );

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<DishFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name_en: '',
      name_gu: '',
      name_hi: '',
      default_price_paise: null,
      default_uchak_rate_paise: null,
      active: true,
    },
  });

  useEffect(() => {
    if (!open) return;
    if (dish) {
      reset({
        name_en: dish.name_en,
        name_gu: dish.name_gu ?? '',
        name_hi: dish.name_hi ?? '',
        default_price_paise: dish.default_price_paise,
        default_uchak_rate_paise: dish.default_uchak_rate_paise,
        active: dish.active,
      });
    } else {
      reset({
        name_en: '',
        name_gu: '',
        name_hi: '',
        default_price_paise: null,
        default_uchak_rate_paise: null,
        active: true,
      });
    }
  }, [open, dish, reset]);

  const isSaving = createDish.isPending || updateDish.isPending;

  const onSubmit = async (values: DishFormValues) => {
    const payload = {
      name_en: values.name_en.trim(),
      name_gu: values.name_gu.trim() || null,
      name_hi: values.name_hi.trim() || null,
      default_price_paise: values.default_price_paise,
      default_uchak_rate_paise: values.default_uchak_rate_paise,
      active: values.active,
    };

    try {
      if (dish) {
        await updateDish.mutateAsync({ id: dish.id, ...payload });
      } else {
        await createDish.mutateAsync(payload);
      }
      onOpenChange(false);
    } catch {
      // Error toast is handled by useCrudMutation
    }
  };

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={dish ? t('dishes.editDish') : t('dishes.addDish')}
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <div className="space-y-1.5">
          <Label htmlFor="dish-name-en">{t('dishes.nameEn')} *</Label>
          <Input id="dish-name-en" disabled={isSaving} {...register('name_en')} />
          {errors.name_en && (
            <p className="text-xs text-destructive">{errors.name_en.message}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="dish-name-gu">{t('dishes.nameGu')}</Label>
          <Input id="dish-name-gu" disabled={isSaving} {...register('name_gu')} />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="dish-name-hi">{t('dishes.nameHi')}</Label>
          <Input id="dish-name-hi" disabled={isSaving} {...register('name_hi')} />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="dish-price">{t('dishes.defaultPrice')}</Label>
            <Controller
              control={control}
              name="default_price_paise"
              render={({ field }) => (
                <MoneyInput
                  id="dish-price"
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  disabled={isSaving}
                />
              )}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="dish-uchak">{t('dishes.defaultUchakRate')}</Label>
            <Controller
              control={control}
              name="default_uchak_rate_paise"
              render={({ field }) => (
                <MoneyInput
                  id="dish-uchak"
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  disabled={isSaving}
                />
              )}
            />
          </div>
        </div>

        <label className="flex items-center gap-2.5 py-1 text-sm font-medium cursor-pointer">
          <input
            type="checkbox"
            className="h-4 w-4 rounded border-input accent-primary"
            disabled={isSaving}
            {...register('active')}
          />
          {t('common.active')}
        </label>

        <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="outline"
            disabled={isSaving}
            onClick={() => onOpenChange(false)}
          >
            {t('common.cancel')}
          </Button>
          <Button type="submit" disabled={isSaving}>
            {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
            {isSaving ? t('common.saving') : t('common.save')}
          </Button>
        </div>
      </form>
    </FormDialog>
  );
}
