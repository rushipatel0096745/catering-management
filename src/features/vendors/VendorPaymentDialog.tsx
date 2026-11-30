import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import { FormDialog } from '@/components/common/FormDialog';
import { MoneyInput } from '@/components/common/MoneyInput';
import { Button } from '@/components/ui/button';
import { PAY_MODE_KEY } from '@/lib/i18nKeys';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { PayMode } from '@/types/database';
import { useCreateVendorPayment } from './useVendors';

const PAY_MODES: PayMode[] = ['cash', 'online', 'cheque'];

function todayIso(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

const schema = z.object({
  amount_paise: z.number().int().positive('Amount must be greater than zero'),
  mode: z.enum(['cash', 'online', 'cheque']),
  paid_on: z.string().min(1),
  note: z.string().optional(),
});

type FormValues = z.infer<typeof schema>;

interface VendorPaymentDialogProps {
  vendorId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function VendorPaymentDialog({
  vendorId,
  open,
  onOpenChange,
}: VendorPaymentDialogProps) {
  const { t } = useTranslation();
  const createPayment = useCreateVendorPayment(vendorId);

  const {
    control,
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      amount_paise: undefined as unknown as number,
      mode: 'cash',
      paid_on: todayIso(),
      note: '',
    },
  });

  const onSubmit = async (values: FormValues) => {
    try {
      await createPayment.mutateAsync({
        amount_paise: values.amount_paise,
        mode: values.mode,
        paid_on: values.paid_on,
        note: values.note?.trim() || null,
      });
      reset({
        amount_paise: undefined as unknown as number,
        mode: 'cash',
        paid_on: todayIso(),
        note: '',
      });
      onOpenChange(false);
    } catch {
      // Toast handled by hook
    }
  };

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={t('vendors.addPayment')}
    >
      <form onSubmit={handleSubmit((v) => void onSubmit(v))} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="vp-amount">{t('expenses.amount')} *</Label>
          <Controller
            control={control}
            name="amount_paise"
            render={({ field }) => (
              <MoneyInput
                id="vp-amount"
                value={field.value}
                onChange={(val) => field.onChange(val ?? 0)}
                onBlur={field.onBlur}
                className="min-h-[44px]"
              />
            )}
          />
          {errors.amount_paise && (
            <p className="text-xs text-destructive">{t('expenses.amountRequired')}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="vp-mode">{t('expenses.mode')} *</Label>
          <select
            id="vp-mode"
            {...register('mode')}
            className="flex min-h-[44px] w-full rounded-md border border-input bg-background px-3 text-sm"
          >
            {PAY_MODES.map((m) => (
              <option key={m} value={m}>
                {t(PAY_MODE_KEY[m])}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="vp-date">{t('expenses.date')} *</Label>
          <Input
            id="vp-date"
            type="date"
            className="min-h-[44px]"
            {...register('paid_on')}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="vp-note">{t('common.notes')}</Label>
          <Input
            id="vp-note"
            className="min-h-[44px]"
            {...register('note')}
          />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="min-h-[44px]"
          >
            {t('common.cancel')}
          </Button>
          <Button
            type="submit"
            disabled={createPayment.isPending}
            className="min-h-[44px]"
          >
            {createPayment.isPending ? t('common.saving') : t('common.save')}
          </Button>
        </div>
      </form>
    </FormDialog>
  );
}
