import { useEffect, useMemo } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2 } from 'lucide-react';
import { z } from 'zod';
import { Combobox } from '@/components/common/Combobox';
import { FormDialog } from '@/components/common/FormDialog';
import { MoneyInput } from '@/components/common/MoneyInput';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { STAFF_PAY_TYPE_KEY } from '@/lib/i18nKeys';
import type { Staff } from '@/types/database';
import { useCreateStaff, useUpdateStaff } from './useStaff';

const STAFF_SUGGESTION_KEY: Record<string, string> = {
  maharaj: 'staff.suggestions.maharaj',
  helper: 'staff.suggestions.helper',
  waiter: 'staff.suggestions.waiter',
  cleaner: 'staff.suggestions.cleaner',
  driver: 'staff.suggestions.driver',
  'team leader': 'staff.suggestions.team leader',
};

const STAFF_TYPE_SUGGESTIONS = [
  'maharaj',
  'helper',
  'waiter',
  'cleaner',
  'driver',
  'team leader',
] as const;

const PAY_TYPES = ['per_event', 'daily', 'per_dish', 'monthly', 'team'] as const;

type StaffFormValues = {
  name: string;
  phone: string;
  staff_type: string;
  default_pay_type: string;
  default_rate_paise: number | null;
  is_team_leader: boolean;
  active: boolean;
};

interface StaffFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  staff: Staff | null;
}

export function StaffFormDialog({ open, onOpenChange, staff }: StaffFormDialogProps) {
  const { t } = useTranslation();
  const createStaff = useCreateStaff();
  const updateStaff = useUpdateStaff();

  const schema = useMemo(
    () =>
      z.object({
        name: z.string().trim().min(1, t('common.required')),
        phone: z.string(),
        staff_type: z.string(),
        default_pay_type: z.string(),
        default_rate_paise: z.number().int().min(0).nullable(),
        is_team_leader: z.boolean(),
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
  } = useForm<StaffFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: '',
      phone: '',
      staff_type: '',
      default_pay_type: 'per_event',
      default_rate_paise: null,
      is_team_leader: false,
      active: true,
    },
  });

  useEffect(() => {
    if (!open) return;
    if (staff) {
      reset({
        name: staff.name,
        phone: staff.phone ?? '',
        staff_type: staff.staff_type ?? '',
        default_pay_type: staff.default_pay_type ?? 'per_event',
        default_rate_paise: staff.default_rate_paise,
        is_team_leader: staff.is_team_leader,
        active: staff.active,
      });
    } else {
      reset({
        name: '',
        phone: '',
        staff_type: '',
        default_pay_type: 'per_event',
        default_rate_paise: null,
        is_team_leader: false,
        active: true,
      });
    }
  }, [open, staff, reset]);

  const isSaving = createStaff.isPending || updateStaff.isPending;

  const onSubmit = async (values: StaffFormValues) => {
    const payload = {
      name: values.name.trim(),
      phone: values.phone.trim() || null,
      staff_type: values.staff_type.trim() || null,
      default_pay_type: values.default_pay_type || null,
      default_rate_paise: values.default_rate_paise,
      is_team_leader: values.is_team_leader,
      active: values.active,
    };

    try {
      if (staff) {
        await updateStaff.mutateAsync({ id: staff.id, ...payload });
      } else {
        await createStaff.mutateAsync(payload);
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
      title={staff ? t('staff.editStaff') : t('staff.addStaff')}
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <div className="space-y-1.5">
          <Label htmlFor="staff-name">{t('common.name')} *</Label>
          <Input id="staff-name" disabled={isSaving} {...register('name')} />
          {errors.name && (
            <p className="text-xs text-destructive">{errors.name.message}</p>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="staff-phone">{t('common.phone')}</Label>
            <Input
              id="staff-phone"
              type="tel"
              disabled={isSaving}
              {...register('phone')}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="staff-type">{t('staff.staffType')}</Label>
            <Controller
              control={control}
              name="staff_type"
              render={({ field }) => (
                <Combobox
                  id="staff-type"
                  disabled={isSaving}
                  allowCustom
                  options={STAFF_TYPE_SUGGESTIONS.map((s) => ({
                    value: s,
                    label: t(STAFF_SUGGESTION_KEY[s] ?? s, { defaultValue: s }),
                  }))}
                  value={field.value}
                  onChange={field.onChange}
                />
              )}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="staff-pay-type">{t('staff.defaultPayType')}</Label>
            <select
              id="staff-pay-type"
              disabled={isSaving}
              className="flex h-11 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              {...register('default_pay_type')}
            >
              {PAY_TYPES.map((pt) => (
                <option key={pt} value={pt}>
                  {t(STAFF_PAY_TYPE_KEY[pt])}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="staff-rate">{t('staff.defaultRate')}</Label>
            <Controller
              control={control}
              name="default_rate_paise"
              render={({ field }) => (
                <MoneyInput
                  id="staff-rate"
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  disabled={isSaving}
                />
              )}
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-6 py-1">
          <label className="flex items-center gap-2 text-sm font-medium cursor-pointer">
            <input
              type="checkbox"
              className="h-4 w-4 rounded border-input accent-primary"
              disabled={isSaving}
              {...register('is_team_leader')}
            />
            {t('staff.isTeamLeader')}
          </label>

          <label className="flex items-center gap-2 text-sm font-medium cursor-pointer">
            <input
              type="checkbox"
              className="h-4 w-4 rounded border-input accent-primary"
              disabled={isSaving}
              {...register('active')}
            />
            {t('common.active')}
          </label>
        </div>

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
