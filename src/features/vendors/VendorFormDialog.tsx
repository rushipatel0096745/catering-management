import { useEffect, useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2 } from 'lucide-react';
import { z } from 'zod';
import { FormDialog } from '@/components/common/FormDialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { Vendor } from '@/types/database';
import { useCreateVendor, useUpdateVendor } from './useVendors';

type VendorFormValues = {
  name: string;
  phone: string;
  notes: string;
};

interface VendorFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  vendor: Vendor | null;
}

export function VendorFormDialog({ open, onOpenChange, vendor }: VendorFormDialogProps) {
  const { t } = useTranslation();
  const createVendor = useCreateVendor();
  const updateVendor = useUpdateVendor();

  const schema = useMemo(
    () =>
      z.object({
        name: z.string().trim().min(1, t('common.required')),
        phone: z.string(),
        notes: z.string(),
      }),
    [t],
  );

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<VendorFormValues>({
    resolver: zodResolver(schema),
    defaultValues: { name: '', phone: '', notes: '' },
  });

  useEffect(() => {
    if (!open) return;
    if (vendor) {
      reset({
        name: vendor.name,
        phone: vendor.phone ?? '',
        notes: vendor.notes ?? '',
      });
    } else {
      reset({ name: '', phone: '', notes: '' });
    }
  }, [open, vendor, reset]);

  const isSaving = createVendor.isPending || updateVendor.isPending;

  const onSubmit = async (values: VendorFormValues) => {
    const payload = {
      name: values.name.trim(),
      phone: values.phone.trim() || null,
      notes: values.notes.trim() || null,
    };

    try {
      if (vendor) {
        await updateVendor.mutateAsync({ id: vendor.id, ...payload });
      } else {
        await createVendor.mutateAsync(payload);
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
      title={vendor ? t('vendors.editVendor') : t('vendors.addVendor')}
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <div className="space-y-1.5">
          <Label htmlFor="vendor-name">{t('common.name')} *</Label>
          <Input id="vendor-name" disabled={isSaving} {...register('name')} />
          {errors.name && (
            <p className="text-xs text-destructive">{errors.name.message}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="vendor-phone">{t('common.phone')}</Label>
          <Input
            id="vendor-phone"
            type="tel"
            disabled={isSaving}
            {...register('phone')}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="vendor-notes">{t('common.notes')}</Label>
          <textarea
            id="vendor-notes"
            rows={3}
            disabled={isSaving}
            className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
            {...register('notes')}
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
