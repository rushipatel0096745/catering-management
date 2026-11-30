import { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2, Plus } from 'lucide-react';
import { z } from 'zod';
import { DataTable, type DataTableColumn } from '@/components/common/DataTable';
import { FormDialog } from '@/components/common/FormDialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { Unit } from '@/types/database';
import { useCreateUnit, useUnitsList } from './useSettings';

type UnitFormValues = { code: string; name: string };

export function UnitsTab() {
  const { t } = useTranslation();
  const { data = [], isLoading, isError, error, refetch } = useUnitsList();
  const createUnit = useCreateUnit();
  const [dialogOpen, setDialogOpen] = useState(false);

  const schema = useMemo(
    () =>
      z.object({
        code: z.string().trim().min(1, t('common.required')),
        name: z.string().trim().min(1, t('common.required')),
      }),
    [t],
  );

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<UnitFormValues>({
    resolver: zodResolver(schema),
    defaultValues: { code: '', name: '' },
  });

  useEffect(() => {
    if (dialogOpen) reset({ code: '', name: '' });
  }, [dialogOpen, reset]);

  const isSaving = createUnit.isPending;

  const onSubmit = async (values: UnitFormValues) => {
    try {
      await createUnit.mutateAsync({
        code: values.code.trim().toLowerCase(),
        name: values.name.trim(),
      });
      setDialogOpen(false);
    } catch {
      // Handled by useCrudMutation
    }
  };

  const columns: DataTableColumn<Unit>[] = [
    {
      key: 'code',
      header: t('settings.units.code'),
      cell: (u) => <span className="font-mono text-xs font-semibold">{u.code}</span>,
    },
    {
      key: 'name',
      header: t('settings.units.name'),
      cell: (u) => <span className="font-medium">{u.name}</span>,
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button type="button" onClick={() => setDialogOpen(true)}>
          <Plus className="h-4 w-4" />
          {t('settings.units.add')}
        </Button>
      </div>

      <DataTable
        data={data}
        columns={columns}
        getRowId={(u) => u.code}
        isLoading={isLoading}
        isError={isError}
        errorMessage={error instanceof Error ? error.message : undefined}
        onRetry={() => void refetch()}
      />

      <FormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        title={t('settings.units.add')}
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="unit-code">{t('settings.units.code')} *</Label>
            <Input
              id="unit-code"
              placeholder={t('settings.units.codePlaceholder')}
              disabled={isSaving}
              {...register('code')}
            />
            {errors.code && (
              <p className="text-xs text-destructive">{errors.code.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="unit-name">{t('settings.units.name')} *</Label>
            <Input id="unit-name" disabled={isSaving} {...register('name')} />
            {errors.name && (
              <p className="text-xs text-destructive">{errors.name.message}</p>
            )}
          </div>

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
