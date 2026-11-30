import { useEffect, useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2, Pencil, Plus } from 'lucide-react';
import { z } from 'zod';
import { DataTable, type DataTableColumn } from '@/components/common/DataTable';
import { FormDialog } from '@/components/common/FormDialog';
import { MoneyInput } from '@/components/common/MoneyInput';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PRICING_MODE_KEY } from '@/lib/i18nKeys';
import { formatINR } from '@/lib/money';
import { cn } from '@/lib/utils';
import type { PricingMode, PricingRule } from '@/types/database';
import {
  useCreatePricingRule,
  usePricingRulesList,
  useUpdatePricingRule,
} from './useSettings';

const PRICING_MODES: PricingMode[] = [
  'direct',
  'per_plate',
  'per_dish',
  'uchak_per_dish',
  'uchak_per_batch',
  'uchak_per_event',
  'lump_sum',
];

type RuleFormValues = {
  name: string;
  mode: PricingMode;
  default_rate_paise: number | null;
  batch_size: string;
  notes: string;
  active: boolean;
};

export function PricingRulesTab() {
  const { t } = useTranslation();
  const { data = [], isLoading, isError, error, refetch } = usePricingRulesList();
  const createRule = useCreatePricingRule();
  const updateRule = useUpdatePricingRule();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<PricingRule | null>(null);

  const schema = useMemo(
    () =>
      z
        .object({
          name: z.string().trim().min(1, t('common.required')),
          mode: z.enum([
            'direct',
            'per_plate',
            'per_dish',
            'uchak_per_dish',
            'uchak_per_batch',
            'uchak_per_event',
            'lump_sum',
          ]),
          default_rate_paise: z.number().int().min(0).nullable(),
          batch_size: z.string(),
          notes: z.string(),
          active: z.boolean(),
        })
        .superRefine((val, ctx) => {
          if (val.mode === 'uchak_per_batch') {
            const num = Number(val.batch_size);
            if (!val.batch_size.trim() || !Number.isFinite(num) || num <= 0) {
              ctx.addIssue({
                code: z.ZodIssueCode.custom,
                path: ['batch_size'],
                message: t('settings.pricingRules.batchSizeRequired'),
              });
            }
          }
        }),
    [t],
  );

  const {
    register,
    control,
    watch,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<RuleFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: '',
      mode: 'uchak_per_dish',
      default_rate_paise: null,
      batch_size: '',
      notes: '',
      active: true,
    },
  });

  const selectedMode = watch('mode');

  useEffect(() => {
    if (!dialogOpen) return;
    if (editing) {
      reset({
        name: editing.name,
        mode: editing.mode,
        default_rate_paise: editing.default_rate_paise,
        batch_size: editing.batch_size ? String(editing.batch_size) : '',
        notes: editing.notes ?? '',
        active: editing.active,
      });
    } else {
      reset({
        name: '',
        mode: 'uchak_per_dish',
        default_rate_paise: null,
        batch_size: '',
        notes: '',
        active: true,
      });
    }
  }, [dialogOpen, editing, reset]);

  const isSaving = createRule.isPending || updateRule.isPending;

  const onSubmit = async (values: RuleFormValues) => {
    const parsedBatch =
      values.mode === 'uchak_per_batch' && values.batch_size.trim()
        ? Number(values.batch_size)
        : null;

    const payload = {
      name: values.name.trim(),
      mode: values.mode,
      default_rate_paise: values.default_rate_paise,
      batch_size: parsedBatch,
      notes: values.notes.trim() || null,
      active: values.active,
    };

    try {
      if (editing) {
        await updateRule.mutateAsync({ id: editing.id, ...payload });
      } else {
        await createRule.mutateAsync(payload);
      }
      setDialogOpen(false);
    } catch {
      // Handled by useCrudMutation
    }
  };

  const columns: DataTableColumn<PricingRule>[] = [
    {
      key: 'name',
      header: t('settings.pricingRules.name'),
      cell: (r) => <span className="font-medium">{r.name}</span>,
    },
    {
      key: 'mode',
      header: t('settings.pricingRules.mode'),
      cell: (r) => t(PRICING_MODE_KEY[r.mode]),
    },
    {
      key: 'rate',
      header: t('settings.pricingRules.defaultRate'),
      className: 'text-right tabular-nums',
      cell: (r) => formatINR(r.default_rate_paise),
    },
    {
      key: 'batch',
      header: t('settings.pricingRules.batchSize'),
      className: 'text-right tabular-nums',
      cell: (r) => (r.batch_size ? String(r.batch_size) : '—'),
    },
    {
      key: 'status',
      header: t('common.status'),
      cell: (r) => (
        <span
          className={cn(
            'inline-flex rounded-full px-2 py-0.5 text-xs font-medium',
            r.active ? 'bg-emerald-100 text-emerald-800' : 'bg-muted text-muted-foreground',
          )}
        >
          {r.active ? t('common.active') : t('common.inactive')}
        </span>
      ),
    },
    {
      key: 'actions',
      header: t('common.actions'),
      className: 'text-right',
      cell: (r) => (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => {
            setEditing(r);
            setDialogOpen(true);
          }}
        >
          <Pencil className="h-3.5 w-3.5" />
          {t('common.edit')}
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button
          type="button"
          onClick={() => {
            setEditing(null);
            setDialogOpen(true);
          }}
        >
          <Plus className="h-4 w-4" />
          {t('settings.pricingRules.add')}
        </Button>
      </div>

      <DataTable
        data={data}
        columns={columns}
        getRowId={(r) => r.id}
        isLoading={isLoading}
        isError={isError}
        errorMessage={error instanceof Error ? error.message : undefined}
        onRetry={() => void refetch()}
      />

      <FormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        title={
          editing ? t('settings.pricingRules.edit') : t('settings.pricingRules.add')
        }
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="rule-name">{t('settings.pricingRules.name')} *</Label>
            <Input id="rule-name" disabled={isSaving} {...register('name')} />
            {errors.name && (
              <p className="text-xs text-destructive">{errors.name.message}</p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="rule-mode">{t('settings.pricingRules.mode')}</Label>
              <select
                id="rule-mode"
                disabled={isSaving}
                className="flex h-11 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                {...register('mode')}
              >
                {PRICING_MODES.map((m) => (
                  <option key={m} value={m}>
                    {t(PRICING_MODE_KEY[m])}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="rule-rate">{t('settings.pricingRules.defaultRate')}</Label>
              <Controller
                control={control}
                name="default_rate_paise"
                render={({ field }) => (
                  <MoneyInput
                    id="rule-rate"
                    value={field.value}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    disabled={isSaving}
                  />
                )}
              />
            </div>
          </div>

          {selectedMode === 'uchak_per_batch' && (
            <div className="space-y-1.5">
              <Label htmlFor="rule-batch">
                {t('settings.pricingRules.batchSize')} *
              </Label>
              <Input
                id="rule-batch"
                type="number"
                min="1"
                step="1"
                disabled={isSaving}
                {...register('batch_size')}
              />
              {errors.batch_size && (
                <p className="text-xs text-destructive">{errors.batch_size.message}</p>
              )}
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="rule-notes">{t('common.notes')}</Label>
            <textarea
              id="rule-notes"
              rows={2}
              disabled={isSaving}
              className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
              {...register('notes')}
            />
          </div>

          <label className="flex items-center gap-2 text-sm font-medium cursor-pointer">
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
              onClick={() => setDialogOpen(false)}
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
    </div>
  );
}
