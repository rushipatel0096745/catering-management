import { useEffect, useMemo, useState } from 'react';
import { Controller, useFieldArray, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Link, useBlocker, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, Loader2, Plus, Trash2, Users } from 'lucide-react';
import { z } from 'zod';
import { Combobox } from '@/components/common/Combobox';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { MoneyInput } from '@/components/common/MoneyInput';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/features/auth/useAuth';
import { useOrderDraftStore } from '@/stores/orderDraft';
import { DayAvailabilityAlert } from '@/features/calendar/DayAvailabilityAlert';
import { useDateAvailability } from '@/features/calendar/useCalendar';
import { useDishesList } from '@/features/dishes/useDishes';
import { usePricingRulesList } from '@/features/settings/useSettings';
import { EVENT_STATUS_KEY, PRICING_MODE_KEY, SERVICE_TYPE_KEY } from '@/lib/i18nKeys';
import { formatINR } from '@/lib/money';
import type { Dish, EventStatus, PricingMode, ServiceType } from '@/types/database';
import { DishPicker } from './DishPicker';
import { PlateIncludesPicker, type PlateIncludeFormValue } from './PlateIncludesPicker';
import { calcBillTotals, calcLineTotal } from './pricing';
import {
  useClientsList,
  useCreateClient,
  useOrderDetail,
  useSaveEvent,
} from './useOrders';

const PRICING_MODES: PricingMode[] = [
  'per_plate',
  'per_dish',
  'uchak_per_dish',
  'uchak_per_batch',
  'uchak_per_event',
  'lump_sum',
  'direct',
];

const SERVICE_TYPES: ServiceType[] = ['full_service', 'labour_only', 'hybrid'];

const EVENT_STATUSES: EventStatus[] = [
  'enquiry',
  'quotation',
  'confirmed',
  'in_progress',
  'completed',
  'settled',
  'cancelled',
];

const EVENT_TYPE_SUGGESTIONS = ['wedding', 'pooja', 'jaman', 'corporate', 'other'] as const;

type LineFormValue = {
  is_custom: boolean;
  dish_id: string | null;
  dish_name: string;
  pricing_mode: PricingMode;
  quantity: string;
  rate_paise: number | null;
  batch_size: string;
  lump_sum_paise: number | null;
  note: string;
  includes: PlateIncludeFormValue[];
};

type ExtraFormValue = {
  label: string;
  amount_paise: number | null;
};

type OrderFormValues = {
  client_mode: 'existing' | 'new';
  client_id: string;
  new_client_name: string;
  new_client_phone: string;
  title: string;
  event_type: string;
  event_date: string;
  event_time: string;
  venue: string;
  est_guests: string;
  final_guests: string;
  notes: string;
  service_type: ServiceType;
  status: EventStatus;
  discount_paise: number | null;
  lines: LineFormValue[];
  extras: ExtraFormValue[];
};

function todayIso() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function defaultRateForDish(dish: Dish, mode: PricingMode): number | null {
  if (mode === 'uchak_per_dish' || mode === 'uchak_per_batch') {
    return dish.default_uchak_rate_paise ?? dish.default_price_paise;
  }
  return dish.default_price_paise ?? dish.default_uchak_rate_paise;
}

export function OrderFormPage() {
  const { t } = useTranslation();
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const isEdit = Boolean(id);
  const isDirectPreset = searchParams.get('mode') === 'direct';
  const dateParam = searchParams.get('date');
  const initialDate =
    dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam) ? dateParam : todayIso();
  const role = useAuth((s) => s.profile?.role);
  const isOwner = role === 'owner';

  const { data: existingDetail, isLoading: loadingOrder } = useOrderDetail(id, false);
  const { data: clients = [] } = useClientsList();
  const { data: dishes = [] } = useDishesList();
  const { data: pricingRules = [] } = usePricingRulesList();

  const createClient = useCreateClient();
  const saveEvent = useSaveEvent();
  const draft = useOrderDraftStore((s) => s.draft);
  const setDraft = useOrderDraftStore((s) => s.setDraft);
  const clearDraft = useOrderDraftStore((s) => s.clearDraft);
  const [draftDismissed, setDraftDismissed] = useState(false);

  const [allowLeave, setAllowLeave] = useState(false);
  const [pendingModeChange, setPendingModeChange] = useState<{
    idx: number;
    nextMode: PricingMode;
  } | null>(null);

  const defaultBatchRule = useMemo(
    () =>
      pricingRules.find(
        (r) => r.active && r.mode === 'uchak_per_batch' && r.batch_size && r.batch_size > 0,
      ),
    [pricingRules],
  );

  const defaultLineMode: PricingMode = isDirectPreset ? 'direct' : 'uchak_per_dish';

  const schema = useMemo(
    () =>
      z
        .object({
          client_mode: z.enum(['existing', 'new']),
          client_id: z.string(),
          new_client_name: z.string(),
          new_client_phone: z.string(),
          title: z.string().trim().min(1, t('common.required')),
          event_type: z.string(),
          event_date: z.string().min(1, t('common.required')),
          event_time: z.string(),
          venue: z.string(),
          est_guests: z.string(),
          final_guests: z.string(),
          notes: z.string(),
          service_type: z.enum(['full_service', 'labour_only', 'hybrid']),
          status: z.enum([
            'enquiry',
            'quotation',
            'confirmed',
            'in_progress',
            'completed',
            'settled',
            'cancelled',
          ]),
          discount_paise: z.number().int().min(0).nullable(),
          lines: z.array(
            z
              .object({
                is_custom: z.boolean(),
                dish_id: z.string().nullable(),
                dish_name: z.string(),
                pricing_mode: z.enum([
                  'direct',
                  'per_plate',
                  'per_dish',
                  'uchak_per_dish',
                  'uchak_per_batch',
                  'uchak_per_event',
                  'lump_sum',
                ]),
                quantity: z.string(),
                rate_paise: z.number().int().min(0).nullable(),
                batch_size: z.string(),
                lump_sum_paise: z.number().int().min(0).nullable(),
                note: z.string(),
                includes: z.array(
                  z.object({
                    dish_id: z.string().nullable(),
                    dish_name: z.string(),
                    note: z.string(),
                  }),
                ),
              })
              .superRefine((line, ctx) => {
                const hasDish = line.is_custom
                  ? Boolean(line.dish_name.trim())
                  : Boolean(line.dish_id);
                if (!hasDish) {
                  ctx.addIssue({
                    code: z.ZodIssueCode.custom,
                    path: ['dish_name'],
                    message: t('orders.form.lineNeedsDish'),
                  });
                }
                if (line.pricing_mode === 'uchak_per_batch') {
                  const b = Number(line.batch_size);
                  if (!line.batch_size.trim() || !Number.isFinite(b) || b <= 0) {
                    ctx.addIssue({
                      code: z.ZodIssueCode.custom,
                      path: ['batch_size'],
                      message: t('orders.form.batchSizeRequired'),
                    });
                  }
                }
              }),
          ),
          extras: z.array(
            z.object({
              label: z.string().trim().min(1, t('common.required')),
              amount_paise: z.number().int().nullable(),
            }),
          ),
        })
        .superRefine((val, ctx) => {
          if (val.client_mode === 'new' && !val.new_client_name.trim()) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              path: ['new_client_name'],
              message: t('common.required'),
            });
          }
        }),
    [t],
  );

  const {
    register,
    control,
    watch,
    setValue,
    setFocus,
    handleSubmit,
    reset,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<OrderFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      client_mode: 'existing',
      client_id: '',
      new_client_name: '',
      new_client_phone: '',
      title: '',
      event_type: '',
      event_date: initialDate,
      event_time: '',
      venue: '',
      est_guests: '',
      final_guests: '',
      notes: '',
      service_type: 'full_service',
      status: 'enquiry',
      discount_paise: null,
      lines: [
        {
          is_custom: false,
          dish_id: null,
          dish_name: '',
          pricing_mode: defaultLineMode,
          quantity: '0',
          rate_paise: null,
          batch_size: defaultBatchRule?.batch_size ? String(defaultBatchRule.batch_size) : '',
          lump_sum_paise: null,
          note: '',
          includes: [],
        },
      ],
      extras: [],
    },
  });

  useEffect(() => {
    if (!isEdit || !existingDetail || existingDetail.kind !== 'office') return;
    const { event, lines, extras } = existingDetail;
    reset({
      client_mode: 'existing',
      client_id: event.client_id ?? '',
      new_client_name: '',
      new_client_phone: '',
      title: event.title ?? '',
      event_type: event.event_type ?? '',
      event_date: event.event_date,
      event_time: event.event_time ? event.event_time.slice(0, 5) : '',
      venue: event.venue ?? '',
      est_guests: event.est_guests !== null ? String(event.est_guests) : '',
      final_guests: event.final_guests !== null ? String(event.final_guests) : '',
      notes: event.notes ?? '',
      service_type: event.service_type,
      status: event.status,
      discount_paise: event.discount_paise || null,
      lines: lines.map((l) => ({
        is_custom: !l.dish_id,
        dish_id: l.dish_id,
        dish_name: l.dish_name ?? '',
        pricing_mode: l.pricing_mode,
        quantity: String(l.quantity),
        rate_paise: l.rate_paise,
        batch_size: l.batch_size !== null ? String(l.batch_size) : '',
        lump_sum_paise: l.lump_sum_paise,
        note: l.note ?? '',
        includes: (l.includes ?? []).map((inc) => ({
          dish_id: inc.dish_id,
          dish_name: inc.dish_name ?? '',
          note: inc.note ?? '',
        })),
      })),
      extras: extras.map((ex) => ({
        label: ex.label,
        amount_paise: ex.amount_paise,
      })),
    });
  }, [isEdit, existingDetail, reset]);

  const {
    fields: lineFields,
    append: appendLine,
    remove: removeLine,
  } = useFieldArray({ control, name: 'lines' });

  const {
    fields: extraFields,
    append: appendExtra,
    remove: removeExtra,
  } = useFieldArray({ control, name: 'extras' });

  const watchedDate = watch('event_date');
  const watchedClientMode = watch('client_mode');
  const watchedEstGuests = watch('est_guests');
  const watchedFinalGuests = watch('final_guests');
  const watchedLines = watch('lines');
  const watchedExtras = watch('extras');
  const watchedDiscount = watch('discount_paise');

  const dateAvailability = useDateAvailability(watchedDate, id);

  // Save draft for new orders on changes
  useEffect(() => {
    if (isEdit || !isDirty) return;
    const sub = watch((values) => {
      setDraft(values as Record<string, unknown>);
    });
    return () => sub.unsubscribe();
  }, [isEdit, isDirty, watch, setDraft]);

  // Unsaved changes guard (browser tab + React Router navigation)
  useEffect(() => {
    if (!isDirty || allowLeave) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [isDirty, allowLeave]);

  const blocker = useBlocker(isDirty && !allowLeave && !isSubmitting);

  const guestCountStr = watchedFinalGuests.trim() || watchedEstGuests.trim() || '0';

  const lineTotals = watchedLines.map((l) =>
    calcLineTotal(
      l.pricing_mode,
      Number(l.quantity) || 0,
      l.rate_paise,
      l.batch_size ? Number(l.batch_size) : null,
      l.lump_sum_paise,
    ),
  );
  const extraAmounts = watchedExtras.map((ex) => ex.amount_paise ?? 0);
  const totals = calcBillTotals(lineTotals, extraAmounts, watchedDiscount);

  const handleApplyGuestsToAll = () => {
    watchedLines.forEach((_, idx) => {
      setValue(`lines.${idx}.quantity`, guestCountStr, { shouldDirty: true });
    });
  };

  const handleAddLine = () => {
    appendLine({
      is_custom: false,
      dish_id: null,
      dish_name: '',
      pricing_mode: defaultLineMode,
      quantity: isDirectPreset ? '1' : guestCountStr,
      rate_paise: null,
      batch_size: defaultBatchRule?.batch_size ? String(defaultBatchRule.batch_size) : '',
      lump_sum_paise: null,
      note: '',
      includes: [],
    });
  };

  const applyLineModeChange = (idx: number, nextMode: PricingMode, clearIncludes: boolean) => {
    const line = watchedLines[idx];
    if (!line) return;
    setValue(`lines.${idx}.pricing_mode`, nextMode, { shouldDirty: true });
    if (clearIncludes) {
      setValue(`lines.${idx}.includes`, [], { shouldDirty: true });
    }
    if (nextMode === 'uchak_per_batch' && !line.batch_size && defaultBatchRule?.batch_size) {
      setValue(`lines.${idx}.batch_size`, String(defaultBatchRule.batch_size), {
        shouldDirty: true,
      });
    }
    if (line.dish_id) {
      const dish = dishes.find((d) => d.id === line.dish_id);
      if (dish) {
        const rate = defaultRateForDish(dish, nextMode);
        if (rate !== null) {
          setValue(`lines.${idx}.rate_paise`, rate, { shouldDirty: true });
        }
      }
    }
  };

  const onSubmit = async (values: OrderFormValues) => {
    try {
      let clientId: string | null = values.client_id || null;
      if (values.client_mode === 'new') {
        const created = await createClient.mutateAsync({
          name: values.new_client_name.trim(),
          phone: values.new_client_phone.trim() || null,
        });
        clientId = created.id;
      }

      const payload = {
        id: isEdit ? id : undefined,
        client_id: clientId,
        title: values.title.trim(),
        event_type: values.event_type.trim() || null,
        event_date: values.event_date,
        event_time: values.event_time.trim() || null,
        venue: values.venue.trim() || null,
        ...(isOwner ? { status: values.status } : isEdit ? {} : { status: 'enquiry' as const }),
        service_type: values.service_type,
        est_guests: values.est_guests.trim() ? Number(values.est_guests) : null,
        final_guests: values.final_guests.trim() ? Number(values.final_guests) : null,
        discount_paise: values.discount_paise ?? 0,
        notes: values.notes.trim() || null,
        lines: values.lines.map((l) => ({
          dish_id: l.is_custom ? null : l.dish_id,
          dish_name: l.is_custom ? l.dish_name.trim() : null,
          pricing_mode: l.pricing_mode,
          quantity: Number(l.quantity) || 0,
          rate_paise: l.rate_paise,
          batch_size:
            l.pricing_mode === 'uchak_per_batch' && l.batch_size.trim()
              ? Number(l.batch_size)
              : null,
          lump_sum_paise:
            l.pricing_mode === 'uchak_per_event' || l.pricing_mode === 'lump_sum'
              ? l.lump_sum_paise ?? 0
              : null,
          note: l.note.trim() || null,
          includes:
            l.pricing_mode === 'per_plate'
              ? l.includes.map((inc, incIdx) => ({
                  dish_id: inc.dish_id || null,
                  dish_name: inc.dish_id ? null : inc.dish_name.trim() || null,
                  sort_order: incIdx,
                  note: inc.note.trim() || null,
                }))
              : [],
        })),
        extras: values.extras.map((ex) => ({
          label: ex.label.trim(),
          amount_paise: ex.amount_paise ?? 0,
        })),
      };

      const savedId = await saveEvent.mutateAsync(payload);
      if (!isEdit) clearDraft();
      setAllowLeave(true);
      navigate(`/orders/${savedId}`, { replace: true });
    } catch {
      // Error toast handled by useCrudMutation
    }
  };

  const onInvalid = (errs: Record<string, unknown>) => {
    const firstKey = Object.keys(errs)[0];
    if (firstKey) {
      setFocus(firstKey as keyof OrderFormValues);
    }
  };

  if (isEdit && loadingOrder) {
    return <div className="h-64 animate-pulse rounded-lg border bg-muted/40" />;
  }

  const isSaving = createClient.isPending || saveEvent.isPending;

  return (
    <div className="mx-auto max-w-4xl space-y-4 pb-28 md:pb-8">
      <div className="flex items-center gap-3">
        <Button asChild variant="ghost" size="icon">
          <Link to={isEdit ? `/orders/${id}` : '/orders'} aria-label={t('orders.backToOrders')}>
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </Button>
        <h1 className="text-2xl font-bold tracking-tight">
          {isEdit
            ? t('orders.editOrder')
            : isDirectPreset
              ? t('orders.directOrder')
              : t('orders.newOrder')}
        </h1>
      </div>

      {/* Desktop section jump list */}
      <div className="hidden md:flex flex-wrap gap-2 text-xs">
        {[
          { href: '#sec-client', label: t('orders.form.clientSection') },
          { href: '#sec-event', label: t('orders.form.eventSection') },
          { href: '#sec-menu', label: t('orders.form.menuSection') },
          { href: '#sec-extras', label: t('orders.form.extrasSection') },
        ].map((s) => (
          <a
            key={s.href}
            href={s.href}
            className="rounded-full border bg-card px-3 py-1 font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            {s.label}
          </a>
        ))}
      </div>

      {!isEdit && draft && !draftDismissed && !isDirty && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-950">
          <span>{t('orders.form.draftAvailable')}</span>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                reset(draft as unknown as OrderFormValues);
                setDraftDismissed(true);
              }}
            >
              {t('orders.form.restoreDraft')}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => {
                clearDraft();
                setDraftDismissed(true);
              }}
            >
              {t('orders.form.discardDraft')}
            </Button>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit, onInvalid)} className="space-y-4" noValidate>
        {/* 1. Client */}
        <Card id="sec-client">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">{t('orders.form.clientSection')}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex gap-2">
              <Button
                type="button"
                size="sm"
                variant={watchedClientMode === 'existing' ? 'default' : 'outline'}
                onClick={() => setValue('client_mode', 'existing', { shouldDirty: true })}
              >
                {t('orders.form.existingClient')}
              </Button>
              <Button
                type="button"
                size="sm"
                variant={watchedClientMode === 'new' ? 'default' : 'outline'}
                onClick={() => setValue('client_mode', 'new', { shouldDirty: true })}
              >
                {t('orders.form.newClient')}
              </Button>
            </div>

            {watchedClientMode === 'existing' ? (
              <Controller
                control={control}
                name="client_id"
                render={({ field }) => (
                  <Combobox
                    aria-label={t('orders.form.clientSection')}
                    disabled={isSaving}
                    placeholder={t('orders.form.selectClient')}
                    options={clients.map((c) => ({
                      value: c.id,
                      label: c.name,
                      sublabel: c.phone ?? undefined,
                      searchText: c.phone ?? undefined,
                    }))}
                    value={field.value}
                    onChange={field.onChange}
                  />
                )}
              />
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="new-client-name">{t('orders.form.clientName')} *</Label>
                  <Input
                    id="new-client-name"
                    disabled={isSaving}
                    {...register('new_client_name')}
                  />
                  {errors.new_client_name && (
                    <p className="text-xs text-destructive">{errors.new_client_name.message}</p>
                  )}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="new-client-phone">{t('orders.form.clientPhone')}</Label>
                  <Input
                    id="new-client-phone"
                    type="tel"
                    disabled={isSaving}
                    {...register('new_client_phone')}
                  />
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* 2. Event Details */}
        <Card id="sec-event">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">{t('orders.form.eventSection')}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="ev-title">{t('orders.form.eventTitle')} *</Label>
                <Input id="ev-title" disabled={isSaving} {...register('title')} />
                {errors.title && (
                  <p className="text-xs text-destructive">{errors.title.message}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="ev-type">{t('orders.form.eventType')}</Label>
                <Controller
                  control={control}
                  name="event_type"
                  render={({ field }) => (
                    <Combobox
                      id="ev-type"
                      disabled={isSaving}
                      allowCustom
                      options={EVENT_TYPE_SUGGESTIONS.map((s) => ({
                        value: s,
                        label: s,
                      }))}
                      value={field.value}
                      onChange={field.onChange}
                    />
                  )}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="ev-date">{t('orders.form.eventDate')} *</Label>
                <Input id="ev-date" type="date" disabled={isSaving} {...register('event_date')} />
                {errors.event_date && (
                  <p className="text-xs text-destructive">{errors.event_date.message}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="ev-time">{t('orders.form.eventTime')}</Label>
                <Input id="ev-time" type="time" disabled={isSaving} {...register('event_time')} />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="ev-venue">{t('orders.form.venue')}</Label>
                <Input id="ev-venue" disabled={isSaving} {...register('venue')} />
              </div>
            </div>

            {watchedDate && dateAvailability.data && (
              <DayAvailabilityAlert
                date={watchedDate}
                statusResult={dateAvailability.data.projectedStatus}
                otherOrders={dateAvailability.data.otherOrders}
                showCalendarLink
              />
            )}

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="ev-est-guests">{t('orders.form.estGuests')}</Label>
                <Input
                  id="ev-est-guests"
                  type="number"
                  min="0"
                  disabled={isSaving}
                  {...register('est_guests')}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="ev-final-guests">{t('orders.form.finalGuests')}</Label>
                <Input
                  id="ev-final-guests"
                  type="number"
                  min="0"
                  disabled={isSaving}
                  {...register('final_guests')}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ev-notes">{t('common.notes')}</Label>
              <textarea
                id="ev-notes"
                rows={2}
                disabled={isSaving}
                className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
                {...register('notes')}
              />
            </div>
          </CardContent>
        </Card>

        {/* 3. Service Type & 8. Status (owner only) */}
        <Card>
          <CardContent className="grid grid-cols-1 gap-4 pt-6 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="ev-service">{t('orders.form.serviceSection')}</Label>
              <select
                id="ev-service"
                disabled={isSaving}
                className="flex h-11 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                {...register('service_type')}
              >
                {SERVICE_TYPES.map((st) => (
                  <option key={st} value={st}>
                    {t(SERVICE_TYPE_KEY[st])}
                  </option>
                ))}
              </select>
            </div>

            {isOwner && (
              <div className="space-y-1.5">
                <Label htmlFor="ev-status">{t('orders.form.statusSection')}</Label>
                <select
                  id="ev-status"
                  disabled={isSaving}
                  className="flex h-11 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  {...register('status')}
                >
                  {EVENT_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {t(EVENT_STATUS_KEY[st])}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </CardContent>
        </Card>

        {/* 4. Menu Lines */}
        <Card id="sec-menu">
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-3">
            <CardTitle className="text-base">{t('orders.form.menuSection')}</CardTitle>
            <div className="flex flex-wrap items-center gap-2">
              {lineFields.length > 0 && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleApplyGuestsToAll}
                >
                  <Users className="h-3.5 w-3.5" />
                  {t('orders.form.applyGuests')}
                </Button>
              )}
              <Button type="button" size="sm" onClick={handleAddLine}>
                <Plus className="h-3.5 w-3.5" />
                {t('orders.form.addLine')}
              </Button>
            </div>
          </CardHeader>

          <CardContent className="space-y-4">
            {lineFields.map((field, idx) => {
              const line = watchedLines[idx];
              if (!line) return null;
              const isLump =
                line.pricing_mode === 'uchak_per_event' || line.pricing_mode === 'lump_sum';
              const isBatch = line.pricing_mode === 'uchak_per_batch';
              const lineErr = errors.lines?.[idx];

              return (
                <div key={field.id} className="space-y-3 rounded-lg border p-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-semibold text-muted-foreground">
                      #{idx + 1}
                    </span>
                    <div className="flex items-center gap-3">
                      <span className="text-sm font-semibold tabular-nums">
                        {t('orders.form.lineTotal')}: {formatINR(lineTotals[idx] ?? 0)}
                      </span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-destructive hover:text-destructive"
                        onClick={() => removeLine(idx)}
                        aria-label={t('common.delete')}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>

                  <DishPicker
                    dishes={dishes}
                    dishId={line.dish_id}
                    dishName={line.dish_name}
                    isCustom={line.is_custom}
                    disabled={isSaving}
                    onToggleCustom={(custom) => {
                      setValue(`lines.${idx}.is_custom`, custom, { shouldDirty: true });
                      if (custom) {
                        setValue(`lines.${idx}.dish_id`, null, { shouldDirty: true });
                      } else {
                        setValue(`lines.${idx}.dish_name`, '', { shouldDirty: true });
                      }
                    }}
                    onCustomNameChange={(name) =>
                      setValue(`lines.${idx}.dish_name`, name, { shouldDirty: true })
                    }
                    onSelectDish={(dish) => {
                      setValue(`lines.${idx}.dish_id`, dish?.id ?? null, {
                        shouldDirty: true,
                      });
                      if (dish) {
                        const rate = defaultRateForDish(dish, line.pricing_mode);
                        if (rate !== null) {
                          setValue(`lines.${idx}.rate_paise`, rate, { shouldDirty: true });
                        }
                      }
                    }}
                  />
                  {lineErr?.dish_name && (
                    <p className="text-xs text-destructive">{lineErr.dish_name.message}</p>
                  )}

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div className="space-y-1.5">
                      <Label>{t('orders.form.pricingMode')}</Label>
                      <select
                        disabled={isSaving}
                        className="flex h-11 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        value={line.pricing_mode}
                        onChange={(e) => {
                          const nextMode = e.target.value as PricingMode;
                          if (
                            line.pricing_mode === 'per_plate' &&
                            nextMode !== 'per_plate' &&
                            line.includes.length > 0
                          ) {
                            setPendingModeChange({ idx, nextMode });
                            return;
                          }
                          applyLineModeChange(idx, nextMode, false);
                        }}
                      >
                        {PRICING_MODES.map((m) => (
                          <option key={m} value={m}>
                            {t(PRICING_MODE_KEY[m])}
                          </option>
                        ))}
                      </select>
                    </div>

                    {!isLump && (
                      <div className="space-y-1.5">
                        <Label>{t('orders.form.quantity')}</Label>
                        <Input
                          type="number"
                          min="0"
                          step="any"
                          disabled={isSaving}
                          {...register(`lines.${idx}.quantity`)}
                        />
                      </div>
                    )}

                    {!isLump ? (
                      <div className="space-y-1.5">
                        <Label>{t('orders.form.rate')}</Label>
                        <Controller
                          control={control}
                          name={`lines.${idx}.rate_paise`}
                          render={({ field: f }) => (
                            <MoneyInput
                              value={f.value}
                              onChange={f.onChange}
                              onBlur={f.onBlur}
                              disabled={isSaving}
                            />
                          )}
                        />
                      </div>
                    ) : (
                      <div className="space-y-1.5 sm:col-span-2">
                        <Label>{t('orders.form.lumpSum')}</Label>
                        <Controller
                          control={control}
                          name={`lines.${idx}.lump_sum_paise`}
                          render={({ field: f }) => (
                            <MoneyInput
                              value={f.value}
                              onChange={f.onChange}
                              onBlur={f.onBlur}
                              disabled={isSaving}
                            />
                          )}
                        />
                      </div>
                    )}
                  </div>

                  {isBatch && (
                    <div className="space-y-1.5 max-w-xs">
                      <Label>{t('orders.form.batchSize')} *</Label>
                      <Input
                        type="number"
                        min="1"
                        step="1"
                        disabled={isSaving}
                        {...register(`lines.${idx}.batch_size`)}
                      />
                      {lineErr?.batch_size && (
                        <p className="text-xs text-destructive">
                          {lineErr.batch_size.message}
                        </p>
                      )}
                    </div>
                  )}

                  {line.pricing_mode === 'per_plate' && (
                    <PlateIncludesPicker
                      dishes={dishes}
                      includes={line.includes}
                      disabled={isSaving}
                      onChange={(next) =>
                        setValue(`lines.${idx}.includes`, next, { shouldDirty: true })
                      }
                    />
                  )}
                </div>
              );
            })}
          </CardContent>
        </Card>

        {/* 5. Extras & 6. Discount */}
        <Card id="sec-extras">
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
            <CardTitle className="text-base">{t('orders.form.extrasSection')}</CardTitle>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => appendExtra({ label: '', amount_paise: null })}
            >
              <Plus className="h-3.5 w-3.5" />
              {t('orders.form.addExtra')}
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {extraFields.map((field, idx) => (
              <div key={field.id} className="flex flex-col gap-2 sm:flex-row sm:items-start">
                <div className="flex-1 space-y-1">
                  <Input
                    placeholder={t('orders.form.extraLabel')}
                    disabled={isSaving}
                    {...register(`extras.${idx}.label`)}
                  />
                  {errors.extras?.[idx]?.label && (
                    <p className="text-xs text-destructive">
                      {errors.extras[idx]?.label?.message}
                    </p>
                  )}
                </div>
                <div className="w-full sm:w-40">
                  <Controller
                    control={control}
                    name={`extras.${idx}.amount_paise`}
                    render={({ field: f }) => (
                      <MoneyInput
                        value={f.value}
                        onChange={f.onChange}
                        onBlur={f.onBlur}
                        disabled={isSaving}
                      />
                    )}
                  />
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-10 w-10 shrink-0 text-destructive hover:text-destructive"
                  onClick={() => removeExtra(idx)}
                  aria-label={t('common.delete')}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}

            <div className="border-t pt-3 max-w-xs space-y-1.5">
              <Label htmlFor="ev-discount">{t('orders.form.discount')}</Label>
              <Controller
                control={control}
                name="discount_paise"
                render={({ field }) => (
                  <MoneyInput
                    id="ev-discount"
                    value={field.value}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    disabled={isSaving}
                  />
                )}
              />
            </div>
          </CardContent>
        </Card>

        {/* 7. Totals (sticky on mobile) */}
        <Card className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] z-20 border-primary/30 bg-background/95 shadow-lg backdrop-blur md:static md:shadow-sm">
          <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="grid grid-cols-2 gap-x-6 gap-y-1 text-xs sm:flex sm:flex-wrap sm:items-center sm:gap-4 sm:text-sm">
              <span>
                {t('orders.form.menuTotal')}:{' '}
                <strong className="tabular-nums">{formatINR(totals.menuTotalPaise)}</strong>
              </span>
              <span>
                {t('orders.form.extrasTotal')}:{' '}
                <strong className="tabular-nums">{formatINR(totals.extrasTotalPaise)}</strong>
              </span>
              <span>
                {t('orders.form.discount')}:{' '}
                <strong className="tabular-nums">-{formatINR(totals.discountPaise)}</strong>
              </span>
              <span className="text-base font-bold text-primary tabular-nums">
                {t('orders.billTotal')}: {formatINR(totals.billTotalPaise)}
              </span>
            </div>

            <Button type="submit" size="lg" disabled={isSaving} className="shrink-0">
              {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
              {isSaving ? t('common.saving') : t('common.save')}
            </Button>
          </CardContent>
        </Card>
      </form>

      <ConfirmDialog
        open={blocker.state === 'blocked'}
        onOpenChange={(open) => {
          if (!open && blocker.state === 'blocked') blocker.reset();
        }}
        title={t('common.confirm')}
        description={t('orders.form.unsavedWarning')}
        onConfirm={() => {
          if (blocker.state === 'blocked') blocker.proceed();
        }}
      />

      <ConfirmDialog
        open={pendingModeChange !== null}
        onOpenChange={(open) => {
          if (!open) setPendingModeChange(null);
        }}
        title={t('common.confirm')}
        description={t('orders.form.discardIncludesWarning')}
        destructive
        onConfirm={() => {
          if (pendingModeChange) {
            applyLineModeChange(pendingModeChange.idx, pendingModeChange.nextMode, true);
            setPendingModeChange(null);
          }
        }}
      />
    </div>
  );
}
