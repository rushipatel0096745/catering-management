import { useEffect, useMemo, useRef, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  ArrowLeft,
  Camera,
  Eye,
  Image as ImageIcon,
  Search,
  Trash2,
} from 'lucide-react';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { MoneyInput } from '@/components/common/MoneyInput';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/features/auth/useAuth';
import { useCategoriesList } from '@/features/settings/useSettings';
import { useVendorsList } from '@/features/vendors/useVendors';
import { getErrorMessage } from '@/hooks/useCrudMutation';
import { formatDate } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useToastStore } from '@/stores/toast';
import { useUiStore } from '@/stores/ui';
import type { ExpensePayMode } from '@/types/database';
import { expenseFormSchema, type ExpenseFormValues } from './expenseSchema';
import { deleteReceiptFile, uploadReceipt } from './receiptStorage';
import { buildReceiptPath, compressReceiptImage } from './receiptUtils';
import { ReceiptViewerDialog } from './ReceiptViewerDialog';
import {
  useCreateExpense,
  useExpenseById,
  useExpenseEventsPicker,
  useUpdateExpense,
} from './useExpenses';

const EXPENSE_MODES: ExpensePayMode[] = ['cash', 'online', 'cheque', 'credit'];

function todayIso(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function ExpenseFormPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const preselectedEventId = searchParams.get('eventId');
  const isEdit = Boolean(id);

  const role = useAuth((s) => s.profile?.role);
  const isSupervisor = role === 'supervisor';
  const canDeleteStorage = role === 'owner' || role === 'manager';

  const toastSuccess = useToastStore((s) => s.success);
  const toastError = useToastStore((s) => s.error);

  const lastCategoryId = useUiStore((s) => s.lastExpenseCategoryId);
  const lastMode = useUiStore((s) => s.lastExpenseMode);
  const lastEventId = useUiStore((s) => s.lastExpenseEventId);
  const setLastExpensePrefs = useUiStore((s) => s.setLastExpensePrefs);

  const { data: existing, isLoading: loadingExisting } = useExpenseById(id);
  const { data: categories = [] } = useCategoriesList();
  const { data: vendors = [] } = useVendorsList();
  const { data: events = [] } = useExpenseEventsPicker(isSupervisor);

  const createExpense = useCreateExpense();
  const updateExpense = useUpdateExpense();

  const activeCategories = useMemo(
    () => categories.filter((c) => c.active),
    [categories],
  );

  const [eventSearch, setEventSearch] = useState('');
  const [vendorSearch, setVendorSearch] = useState('');

  // Receipt state
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const [pendingBlob, setPendingBlob] = useState<Blob | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [existingReceiptPath, setExistingReceiptPath] = useState<string | null>(null);
  const [compressing, setCompressing] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [viewerOpen, setViewerOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const {
    control,
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm<ExpenseFormValues>({
    resolver: zodResolver(expenseFormSchema),
    defaultValues: {
      amount_paise: undefined as unknown as number,
      category_id: lastCategoryId ?? '',
      event_id: preselectedEventId ?? lastEventId ?? null,
      mode: lastMode ?? 'cash',
      vendor_id: null,
      paid_on: todayIso(),
      description: '',
    },
  });

  const selectedMode = watch('mode');
  const selectedCategoryId = watch('category_id');
  const selectedEventId = watch('event_id');
  const selectedVendorId = watch('vendor_id');

  // Pre-select first active category if none selected on create
  useEffect(() => {
    if (isEdit) return;
    if (!selectedCategoryId && activeCategories.length > 0) {
      const validLast = activeCategories.find((c) => c.id === lastCategoryId);
      setValue('category_id', validLast ? validLast.id : activeCategories[0].id);
    }
  }, [isEdit, activeCategories, selectedCategoryId, lastCategoryId, setValue]);

  // Populate form when editing
  useEffect(() => {
    if (!isEdit || !existing) return;
    reset({
      amount_paise: existing.amount_paise,
      category_id: existing.category_id ?? '',
      event_id: existing.event_id,
      mode: existing.mode,
      vendor_id: existing.vendor_id,
      paid_on: existing.paid_on,
      description: existing.description ?? '',
    });
    setExistingReceiptPath(existing.receipt_path);
  }, [isEdit, existing, reset]);

  // Cleanup preview object URL
  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const filteredEvents = useMemo(() => {
    const q = eventSearch.trim().toLowerCase();
    if (!q) return events;
    return events.filter(
      (ev) =>
        (ev.title?.toLowerCase().includes(q) ?? false) ||
        (ev.bill_no != null && String(ev.bill_no).includes(q)) ||
        formatDate(ev.event_date).includes(q),
    );
  }, [events, eventSearch]);

  const filteredVendors = useMemo(() => {
    const q = vendorSearch.trim().toLowerCase();
    if (!q) return vendors;
    return vendors.filter(
      (v) =>
        v.name.toLowerCase().includes(q) ||
        (v.phone?.toLowerCase().includes(q) ?? false),
    );
  }, [vendors, vendorSearch]);

  const handleFilePicked = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setCompressing(true);
    setUploadError(null);
    try {
      const blob = await compressReceiptImage(file);
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setPendingBlob(blob);
      setPreviewUrl(URL.createObjectURL(blob));
    } catch (err) {
      toastError(getErrorMessage(err, t('expenses.compressError')));
    } finally {
      setCompressing(false);
    }
  };

  const clearPendingReceipt = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPendingBlob(null);
    setPreviewUrl(null);
    setUploadError(null);
  };

  const removeAllReceipt = () => {
    clearPendingReceipt();
    setExistingReceiptPath(null);
  };

  const submitExpense = async (
    values: ExpenseFormValues,
    options: { addAnother: boolean; skipReceiptUpload?: boolean },
  ) => {
    setSubmitting(true);
    setUploadError(null);

    let uploadedPath: string | null = null;
    let finalReceiptPath: string | null = existingReceiptPath;

    try {
      if (pendingBlob && !options.skipReceiptUpload) {
        const targetPath = buildReceiptPath(values.event_id, values.paid_on);
        try {
          uploadedPath = await uploadReceipt(pendingBlob, targetPath);
          finalReceiptPath = uploadedPath;
        } catch (err) {
          const msg = getErrorMessage(err, t('expenses.receiptUploadError'));
          setUploadError(msg);
          toastError(msg);
          setSubmitting(false);
          return;
        }
      }

      if (isEdit && id) {
        const previousPath = existing?.receipt_path ?? null;
        await updateExpense.mutateAsync({
          id,
          amount_paise: values.amount_paise,
          category_id: values.category_id,
          event_id: values.event_id,
          mode: values.mode,
          vendor_id: values.vendor_id,
          paid_on: values.paid_on,
          description: values.description?.trim() || null,
          receipt_path: finalReceiptPath,
        });

        // Clean up old storage file if replaced or removed (owner/manager only)
        if (
          canDeleteStorage &&
          previousPath &&
          previousPath !== finalReceiptPath
        ) {
          await deleteReceiptFile(previousPath);
        }

        navigate('/expenses');
        return;
      }

      await createExpense.mutateAsync({
        amount_paise: values.amount_paise,
        category_id: values.category_id,
        event_id: values.event_id,
        mode: values.mode,
        vendor_id: values.vendor_id,
        paid_on: values.paid_on,
        description: values.description?.trim() || null,
        receipt_path: finalReceiptPath,
      });

      setLastExpensePrefs({
        lastExpenseCategoryId: values.category_id,
        lastExpenseMode: values.mode,
        lastExpenseEventId: values.event_id,
      });

      toastSuccess(t('common.saved'));

      if (options.addAnother) {
        clearPendingReceipt();
        setExistingReceiptPath(null);
        reset({
          amount_paise: undefined as unknown as number,
          category_id: values.category_id,
          event_id: values.event_id,
          mode: values.mode,
          vendor_id: values.vendor_id,
          paid_on: values.paid_on,
          description: '',
        });
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else if (preselectedEventId) {
        navigate(`/orders/${preselectedEventId}`);
      } else {
        navigate('/expenses');
      }
    } catch (err) {
      if (uploadedPath) {
        await deleteReceiptFile(uploadedPath);
      }
      if (!isEdit) {
        toastError(getErrorMessage(err, t('common.saveError')));
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (isEdit && loadingExisting) {
    return (
      <div className="mx-auto max-w-2xl space-y-4">
        <div className="h-64 animate-pulse rounded-lg border bg-muted/40" />
      </div>
    );
  }

  const backTarget = preselectedEventId ? `/orders/${preselectedEventId}` : '/expenses';

  return (
    <div className="mx-auto max-w-2xl space-y-4 pb-8">
      <div className="flex items-center justify-between gap-2">
        <Button asChild variant="ghost" size="sm" className="min-h-[44px]">
          <Link to={backTarget}>
            <ArrowLeft className="h-4 w-4" />
            {t('expenses.backToExpenses')}
          </Link>
        </Button>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-xl">
            {isEdit ? t('expenses.editExpense') : t('expenses.newExpense')}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={handleSubmit((vals) =>
              void submitExpense(vals, { addAnother: false }),
            )}
            className="space-y-5"
          >
            {/* 1. Amount */}
            <div className="space-y-1.5">
              <Label htmlFor="expense-amount" className="text-base font-semibold">
                {t('expenses.amount')} *
              </Label>
              <Controller
                control={control}
                name="amount_paise"
                render={({ field }) => (
                  <MoneyInput
                    id="expense-amount"
                    value={field.value}
                    onChange={(val) => field.onChange(val ?? 0)}
                    onBlur={field.onBlur}
                    className="h-14 text-2xl font-bold"
                  />
                )}
              />
              {errors.amount_paise && (
                <p className="text-xs text-destructive">
                  {t('expenses.amountRequired')}
                </p>
              )}
            </div>

            {/* 2. Category (tap chips) */}
            <div className="space-y-2">
              <Label className="text-sm font-medium">{t('expenses.category')} *</Label>
              <div className="flex flex-wrap gap-2">
                {activeCategories.map((cat) => {
                  const selected = selectedCategoryId === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() =>
                        setValue('category_id', cat.id, { shouldValidate: true })
                      }
                      className={cn(
                        'min-h-[44px] rounded-full border px-4 py-2 text-sm font-medium transition-colors cursor-pointer',
                        selected
                          ? 'border-primary bg-primary text-primary-foreground'
                          : 'border-input bg-background hover:bg-muted',
                      )}
                    >
                      {cat.name}
                    </button>
                  );
                })}
              </div>
              {errors.category_id && (
                <p className="text-xs text-destructive">
                  {t('expenses.categoryRequired')}
                </p>
              )}
            </div>

            {/* 3. Event (searchable, General overhead first) */}
            <div className="space-y-2">
              <Label htmlFor="expense-event-search" className="text-sm font-medium">
                {t('expenses.event')}
              </Label>
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="expense-event-search"
                  value={eventSearch}
                  onChange={(e) => setEventSearch(e.target.value)}
                  placeholder={t('expenses.searchEvent')}
                  className="min-h-[44px] pl-9"
                />
              </div>
              <select
                aria-label={t('expenses.event')}
                value={selectedEventId ?? ''}
                onChange={(e) =>
                  setValue('event_id', e.target.value ? e.target.value : null)
                }
                className="flex min-h-[44px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              >
                <option value="">{t('expenses.generalOverhead')}</option>
                {filteredEvents.map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    {ev.bill_no ? `#${ev.bill_no} · ` : ''}
                    {ev.title || t('orders.title')} ({formatDate(ev.event_date)})
                  </option>
                ))}
              </select>
            </div>

            {/* 4. Payment mode */}
            <div className="space-y-2">
              <Label className="text-sm font-medium">{t('expenses.mode')} *</Label>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {EXPENSE_MODES.map((m) => {
                  const selected = selectedMode === m;
                  return (
                    <button
                      key={m}
                      type="button"
                      onClick={() =>
                        setValue('mode', m, { shouldValidate: true })
                      }
                      className={cn(
                        'min-h-[44px] rounded-md border px-3 py-2 text-sm font-medium transition-colors cursor-pointer',
                        selected
                          ? 'border-primary bg-primary text-primary-foreground'
                          : 'border-input bg-background hover:bg-muted',
                      )}
                    >
                      {t(`expenses.modes.${m}`)}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 5. Vendor (optional, required for credit) */}
            <div className="space-y-2">
              <Label htmlFor="expense-vendor-search" className="text-sm font-medium">
                {t('expenses.vendor')}
                {selectedMode === 'credit' ? ' *' : ` (${t('expenses.optional')})`}
              </Label>
              {vendors.length > 5 && (
                <div className="relative">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="expense-vendor-search"
                    value={vendorSearch}
                    onChange={(e) => setVendorSearch(e.target.value)}
                    placeholder={t('expenses.searchVendor')}
                    className="min-h-[44px] pl-9"
                  />
                </div>
              )}
              <select
                aria-label={t('expenses.vendor')}
                value={selectedVendorId ?? ''}
                onChange={(e) =>
                  setValue('vendor_id', e.target.value ? e.target.value : null, {
                    shouldValidate: true,
                  })
                }
                className="flex min-h-[44px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              >
                <option value="">{t('expenses.noVendor')}</option>
                {filteredVendors.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name}
                    {v.phone ? ` (${v.phone})` : ''}
                  </option>
                ))}
              </select>
              {errors.vendor_id && (
                <p className="text-xs text-destructive">
                  {t('expenses.vendorRequiredForCredit')}
                </p>
              )}
            </div>

            {/* 6. Date */}
            <div className="space-y-1.5">
              <Label htmlFor="expense-date" className="text-sm font-medium">
                {t('expenses.date')} *
              </Label>
              <Input
                id="expense-date"
                type="date"
                className="min-h-[44px]"
                {...register('paid_on')}
              />
              {errors.paid_on && (
                <p className="text-xs text-destructive">{t('common.required')}</p>
              )}
            </div>

            {/* 7. Description */}
            <div className="space-y-1.5">
              <Label htmlFor="expense-desc" className="text-sm font-medium">
                {t('expenses.description')} ({t('expenses.optional')})
              </Label>
              <Input
                id="expense-desc"
                placeholder={t('expenses.descriptionPlaceholder')}
                className="min-h-[44px]"
                {...register('description')}
              />
            </div>

            {/* 8. Receipt photo */}
            <div className="space-y-2">
              <Label className="text-sm font-medium">
                {t('expenses.receipt')} ({t('expenses.optional')})
              </Label>

              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={(e) => void handleFilePicked(e)}
              />
              <input
                ref={galleryInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => void handleFilePicked(e)}
              />

              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={compressing}
                  onClick={() => cameraInputRef.current?.click()}
                  className="min-h-[44px]"
                >
                  <Camera className="h-4 w-4" />
                  {t('expenses.takePhoto')}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={compressing}
                  onClick={() => galleryInputRef.current?.click()}
                  className="min-h-[44px]"
                >
                  <ImageIcon className="h-4 w-4" />
                  {t('expenses.choosePhoto')}
                </Button>
              </div>

              {compressing && (
                <p className="text-xs text-muted-foreground">
                  {t('expenses.compressing')}
                </p>
              )}

              {previewUrl && (
                <div className="flex items-center gap-3 rounded-md border p-2">
                  <img
                    src={previewUrl}
                    alt={t('expenses.receipt')}
                    className="h-20 w-20 rounded object-cover"
                  />
                  <div className="flex-1 text-xs text-muted-foreground">
                    {pendingBlob
                      ? `${Math.round(pendingBlob.size / 1024)} KB (JPEG)`
                      : ''}
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={removeAllReceipt}
                    className="min-h-[44px] text-destructive hover:text-destructive"
                  >
                    <Trash2 className="h-4 w-4" />
                    {t('common.delete')}
                  </Button>
                </div>
              )}

              {!previewUrl && existingReceiptPath && (
                <div className="flex items-center justify-between gap-2 rounded-md border p-2.5">
                  <span className="text-sm text-muted-foreground">
                    {t('expenses.receiptAttached')}
                  </span>
                  <div className="flex items-center gap-1">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setViewerOpen(true)}
                      className="min-h-[44px]"
                    >
                      <Eye className="h-4 w-4" />
                      {t('expenses.viewReceipt')}
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={removeAllReceipt}
                      className="min-h-[44px] text-destructive hover:text-destructive"
                    >
                      <Trash2 className="h-4 w-4" />
                      {t('common.delete')}
                    </Button>
                  </div>
                </div>
              )}

              {uploadError && (
                <div className="rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive space-y-2">
                  <p>{uploadError}</p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={submitting}
                    onClick={handleSubmit((vals) =>
                      void submitExpense(vals, {
                        addAnother: false,
                        skipReceiptUpload: true,
                      }),
                    )}
                    className="min-h-[44px] border-destructive/40 text-destructive hover:bg-destructive/10"
                  >
                    {t('expenses.saveWithoutReceipt')}
                  </Button>
                </div>
              )}
            </div>

            {/* Submit buttons */}
            <div className="flex flex-col gap-2 pt-2 sm:flex-row">
              <Button
                type="submit"
                disabled={submitting || compressing}
                className="min-h-[48px] flex-1 text-base"
              >
                {submitting ? t('common.saving') : t('common.save')}
              </Button>
              {!isEdit && (
                <Button
                  type="button"
                  variant="secondary"
                  disabled={submitting || compressing}
                  onClick={handleSubmit((vals) =>
                    void submitExpense(vals, { addAnother: true }),
                  )}
                  className="min-h-[48px] flex-1 text-base"
                >
                  {t('expenses.saveAndAddAnother')}
                </Button>
              )}
            </div>
          </form>
        </CardContent>
      </Card>

      <ReceiptViewerDialog
        receiptPath={existingReceiptPath}
        open={viewerOpen}
        onOpenChange={setViewerOpen}
      />
    </div>
  );
}
