import { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2, RefreshCw } from 'lucide-react';
import { z } from 'zod';
import { MoneyInput } from '@/components/common/MoneyInput';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useBusinessSettings, useUpdateBusinessSettings } from './useSettings';

type BusinessFormValues = {
  business_name: string;
  address: string;
  phone: string;
  bill_prefix: string;
  bill_footer: string;
  daily_event_limit: number;
};

export function BusinessSettingsTab() {
  const { t } = useTranslation();
  const { data, isLoading, isError, refetch } = useBusinessSettings();
  const updateSettings = useUpdateBusinessSettings();
  const [booksStartDate, setBooksStartDate] = useState('');
  const [openingCashPaise, setOpeningCashPaise] = useState<number | null>(0);
  const [openingBankPaise, setOpeningBankPaise] = useState<number | null>(0);

  const schema = useMemo(
    () =>
      z.object({
        business_name: z.string().trim().min(1, t('common.required')),
        address: z.string(),
        phone: z.string(),
        bill_prefix: z.string().trim().min(1, t('common.required')),
        bill_footer: z.string(),
        daily_event_limit: z.coerce.number().int().min(1, t('settings.business.dailyEventLimitMin')),
      }),
    [t],
  );

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<BusinessFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      business_name: '',
      address: '',
      phone: '',
      bill_prefix: 'BILL-',
      bill_footer: '',
      daily_event_limit: 2,
    },
  });

  useEffect(() => {
    if (data) {
      reset({
        business_name: data.business_name,
        address: data.address ?? '',
        phone: data.phone ?? '',
        bill_prefix: data.bill_prefix,
        bill_footer: data.bill_footer ?? '',
        daily_event_limit: data.daily_event_limit ?? 2,
      });
      setBooksStartDate(data.books_start_date ?? '');
      setOpeningCashPaise(data.opening_cash_paise ?? 0);
      setOpeningBankPaise(data.opening_bank_paise ?? 0);
    }
  }, [data, reset]);

  if (isLoading) {
    return <div className="h-48 animate-pulse rounded-lg border bg-muted/40" />;
  }

  if (isError) {
    return (
      <Card className="p-6 text-center">
        <p className="text-sm font-medium">{t('common.loadError')}</p>
        <Button type="button" variant="outline" size="sm" className="mt-3" onClick={() => void refetch()}>
          <RefreshCw className="h-3.5 w-3.5" />
          {t('common.retry')}
        </Button>
      </Card>
    );
  }

  const isSaving = updateSettings.isPending;

  const onSubmit = async (values: BusinessFormValues) => {
    await updateSettings.mutateAsync({
      business_name: values.business_name.trim(),
      address: values.address.trim() || null,
      phone: values.phone.trim() || null,
      bill_prefix: values.bill_prefix.trim(),
      bill_footer: values.bill_footer.trim() || null,
      daily_event_limit: values.daily_event_limit,
      books_start_date: booksStartDate || null,
      opening_cash_paise: openingCashPaise ?? 0,
      opening_bank_paise: openingBankPaise ?? 0,
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">{t('settings.tabs.business')}</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 max-w-lg" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="biz-name">{t('settings.business.businessName')} *</Label>
            <Input id="biz-name" disabled={isSaving} {...register('business_name')} />
            {errors.business_name && (
              <p className="text-xs text-destructive">{errors.business_name.message}</p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="biz-phone">{t('settings.business.phone')}</Label>
              <Input id="biz-phone" type="tel" disabled={isSaving} {...register('phone')} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="biz-prefix">{t('settings.business.billPrefix')} *</Label>
              <Input id="biz-prefix" disabled={isSaving} {...register('bill_prefix')} />
              {errors.bill_prefix && (
                <p className="text-xs text-destructive">{errors.bill_prefix.message}</p>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="biz-address">{t('settings.business.address')}</Label>
            <textarea
              id="biz-address"
              rows={2}
              disabled={isSaving}
              className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
              {...register('address')}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="biz-footer">{t('settings.business.billFooter')}</Label>
            <textarea
              id="biz-footer"
              rows={2}
              disabled={isSaving}
              className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
              {...register('bill_footer')}
            />
          </div>

          <div className="space-y-1.5 max-w-xs">
            <Label htmlFor="biz-daily-limit">{t('settings.business.dailyEventLimit')}</Label>
            <Input
              id="biz-daily-limit"
              type="number"
              min={1}
              step={1}
              disabled={isSaving}
              {...register('daily_event_limit')}
            />
            {errors.daily_event_limit && (
              <p className="text-xs text-destructive">{errors.daily_event_limit.message}</p>
            )}
          </div>

          <div className="space-y-3 border-t pt-4">
            <div>
              <h3 className="text-sm font-semibold">{t('settings.business.openingBalances')}</h3>
              <p className="text-xs text-muted-foreground">
                {t('settings.business.openingBalancesNote')}
              </p>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="biz-books-start">{t('settings.business.booksStartDate')}</Label>
                <Input
                  id="biz-books-start"
                  type="date"
                  disabled={isSaving}
                  value={booksStartDate}
                  onChange={(e) => setBooksStartDate(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="biz-open-cash">{t('settings.business.openingCash')}</Label>
                <MoneyInput
                  id="biz-open-cash"
                  disabled={isSaving}
                  value={openingCashPaise}
                  onChange={setOpeningCashPaise}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="biz-open-bank">{t('settings.business.openingBank')}</Label>
                <MoneyInput
                  id="biz-open-bank"
                  disabled={isSaving}
                  value={openingBankPaise}
                  onChange={setOpeningBankPaise}
                />
              </div>
            </div>
          </div>

          <Button type="submit" disabled={isSaving}>
            {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
            {isSaving ? t('common.saving') : t('common.save')}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
