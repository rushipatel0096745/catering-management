import { useEffect, useMemo } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertTriangle, Loader2 } from 'lucide-react';
import { z } from 'zod';
import { FormDialog } from '@/components/common/FormDialog';
import { MoneyInput } from '@/components/common/MoneyInput';
import { Button } from '@/components/ui/button';
import { PAY_MODE_KEY } from '@/lib/i18nKeys';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { EventPayment, PayMode } from '@/types/database';
import { useCreatePayment, useUpdatePayment } from './usePayments';

const PAY_MODES: PayMode[] = ['cash', 'online', 'cheque'];

type PaymentFormValues = {
  amount_paise: number | null;
  mode: PayMode;
  paid_on: string;
  note: string;
};

function todayIso() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

interface PaymentFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  eventId: string;
  payment: EventPayment | null;
  billTotalPaise: number;
  receivedPaise: number;
  duePaise: number;
}

export function PaymentFormDialog({
  open,
  onOpenChange,
  eventId,
  payment,
  billTotalPaise,
  receivedPaise,
  duePaise,
}: PaymentFormDialogProps) {
  const { t } = useTranslation();
  const createPayment = useCreatePayment(eventId);
  const updatePayment = useUpdatePayment(eventId);

  const schema = useMemo(
    () =>
      z.object({
        amount_paise: z
          .number()
          .int()
          .nullable()
          .refine((v): v is number => v !== null && v > 0, {
            message: t('payments.amountRequired'),
          }),
        mode: z.enum(['cash', 'online', 'cheque']),
        paid_on: z.string().min(1, t('common.required')),
        note: z.string(),
      }),
    [t],
  );

  const {
    register,
    control,
    watch,
    setValue,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<PaymentFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      amount_paise: null,
      mode: 'cash',
      paid_on: todayIso(),
      note: '',
    },
  });

  useEffect(() => {
    if (!open) return;
    if (payment) {
      reset({
        amount_paise: payment.amount_paise,
        mode: payment.mode,
        paid_on: payment.paid_on,
        note: payment.note ?? '',
      });
    } else {
      reset({
        amount_paise: null,
        mode: 'cash',
        paid_on: todayIso(),
        note: '',
      });
    }
  }, [open, payment, reset]);

  const watchedAmount = watch('amount_paise') ?? 0;
  const watchedMode = watch('mode');

  const otherReceived = payment ? receivedPaise - payment.amount_paise : receivedPaise;
  const projectedReceived = otherReceived + watchedAmount;
  const exceedsBill = watchedAmount > 0 && projectedReceived > billTotalPaise;

  const isSaving = createPayment.isPending || updatePayment.isPending;

  const onSubmit = async (values: PaymentFormValues) => {
    if (!values.amount_paise) return;
    const payload = {
      amount_paise: values.amount_paise,
      mode: values.mode,
      paid_on: values.paid_on,
      note: values.note.trim() || null,
    };

    try {
      if (payment) {
        await updatePayment.mutateAsync({ id: payment.id, ...payload });
      } else {
        await createPayment.mutateAsync(payload);
      }
      onOpenChange(false);
    } catch {
      // Error toast handled by useCrudMutation
    }
  };

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={payment ? t('payments.editPayment') : t('payments.addPayment')}
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor="pay-amount">{t('payments.amount')} *</Label>
            {!payment && duePaise > 0 && (
              <Button
                type="button"
                variant="link"
                size="sm"
                className="h-auto p-0 text-xs"
                onClick={() =>
                  setValue('amount_paise', duePaise, { shouldValidate: true })
                }
              >
                {t('payments.payFullBalance')}
              </Button>
            )}
          </div>
          <Controller
            control={control}
            name="amount_paise"
            render={({ field }) => (
              <MoneyInput
                id="pay-amount"
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
                disabled={isSaving}
              />
            )}
          />
          {errors.amount_paise && (
            <p className="text-xs text-destructive">{errors.amount_paise.message}</p>
          )}
        </div>

        {exceedsBill && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <span>{t('payments.exceedsBillWarning')}</span>
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="pay-mode">{t('payments.mode')}</Label>
            <select
              id="pay-mode"
              disabled={isSaving}
              className="flex h-11 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              {...register('mode')}
            >
              {PAY_MODES.map((m) => (
                <option key={m} value={m}>
                  {t(PAY_MODE_KEY[m])}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="pay-date">{t('payments.paidOn')} *</Label>
            <Input
              id="pay-date"
              type="date"
              disabled={isSaving}
              {...register('paid_on')}
            />
            {errors.paid_on && (
              <p className="text-xs text-destructive">{errors.paid_on.message}</p>
            )}
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="pay-note">{t('common.notes')}</Label>
          <Input
            id="pay-note"
            disabled={isSaving}
            placeholder={
              watchedMode === 'cheque' ? t('payments.chequeNoteHint') : undefined
            }
            {...register('note')}
          />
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
