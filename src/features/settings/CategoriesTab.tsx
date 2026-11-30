import { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2, Pencil, Plus } from 'lucide-react';
import { z } from 'zod';
import { DataTable, type DataTableColumn } from '@/components/common/DataTable';
import { FormDialog } from '@/components/common/FormDialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import type { ExpenseCategory } from '@/types/database';
import {
  useCategoriesList,
  useCreateCategory,
  useUpdateCategory,
} from './useSettings';

type CategoryFormValues = { name: string; active: boolean };

export function CategoriesTab() {
  const { t } = useTranslation();
  const { data = [], isLoading, isError, error, refetch } = useCategoriesList();
  const createCategory = useCreateCategory();
  const updateCategory = useUpdateCategory();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<ExpenseCategory | null>(null);

  const schema = useMemo(
    () =>
      z.object({
        name: z.string().trim().min(1, t('common.required')),
        active: z.boolean(),
      }),
    [t],
  );

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CategoryFormValues>({
    resolver: zodResolver(schema),
    defaultValues: { name: '', active: true },
  });

  useEffect(() => {
    if (!dialogOpen) return;
    if (editing) {
      reset({ name: editing.name, active: editing.active });
    } else {
      reset({ name: '', active: true });
    }
  }, [dialogOpen, editing, reset]);

  const isSaving = createCategory.isPending || updateCategory.isPending;

  const onSubmit = async (values: CategoryFormValues) => {
    try {
      if (editing) {
        await updateCategory.mutateAsync({
          id: editing.id,
          name: values.name.trim(),
          active: values.active,
        });
      } else {
        await createCategory.mutateAsync({
          name: values.name.trim(),
          active: values.active,
        });
      }
      setDialogOpen(false);
    } catch {
      // Handled by useCrudMutation
    }
  };

  const columns: DataTableColumn<ExpenseCategory>[] = [
    {
      key: 'name',
      header: t('settings.categories.name'),
      cell: (c) => <span className="font-medium">{c.name}</span>,
    },
    {
      key: 'status',
      header: t('common.status'),
      cell: (c) => (
        <span
          className={cn(
            'inline-flex rounded-full px-2 py-0.5 text-xs font-medium',
            c.active ? 'bg-emerald-100 text-emerald-800' : 'bg-muted text-muted-foreground',
          )}
        >
          {c.active ? t('common.active') : t('common.inactive')}
        </span>
      ),
    },
    {
      key: 'actions',
      header: t('common.actions'),
      className: 'text-right',
      cell: (c) => (
        <div className="inline-flex items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              setEditing(c);
              setDialogOpen(true);
            }}
          >
            <Pencil className="h-3.5 w-3.5" />
            {t('common.edit')}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={updateCategory.isPending}
            onClick={() => void updateCategory.mutate({ id: c.id, active: !c.active })}
          >
            {c.active ? t('common.inactive') : t('common.active')}
          </Button>
        </div>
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
          {t('settings.categories.add')}
        </Button>
      </div>

      <DataTable
        data={data}
        columns={columns}
        getRowId={(c) => c.id}
        isLoading={isLoading}
        isError={isError}
        errorMessage={error instanceof Error ? error.message : undefined}
        onRetry={() => void refetch()}
      />

      <FormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        title={editing ? t('settings.categories.edit') : t('settings.categories.add')}
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="cat-name">{t('settings.categories.name')} *</Label>
            <Input id="cat-name" disabled={isSaving} {...register('name')} />
            {errors.name && (
              <p className="text-xs text-destructive">{errors.name.message}</p>
            )}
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
