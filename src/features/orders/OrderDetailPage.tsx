import { ArrowLeft, Pencil, RefreshCw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useAuth } from '@/features/auth/useAuth';
import { useBusinessSettings } from '@/features/settings/useSettings';
import { formatDate, formatTime } from '@/lib/format';
import { formatINR } from '@/lib/money';
import type { EventStatus } from '@/types/database';
import { OrderStatusBadge } from './OrderStatusBadge';
import { useOrderDetail, useUpdateOrderStatus } from './useOrders';

const EVENT_STATUSES: EventStatus[] = [
  'enquiry',
  'quotation',
  'confirmed',
  'in_progress',
  'completed',
  'settled',
  'cancelled',
];

const DISABLED_TABS = ['payments', 'expenses', 'staff', 'stock', 'bill'] as const;

export function OrderDetailPage() {
  const { t } = useTranslation();
  const { id } = useParams<{ id: string }>();
  const role = useAuth((s) => s.profile?.role);
  const isSupervisor = role === 'supervisor';
  const isOwner = role === 'owner';
  const canEdit = role === 'owner' || role === 'manager';

  const { data, isLoading, isError, error, refetch } = useOrderDetail(id, isSupervisor);
  const { data: biz } = useBusinessSettings();
  const updateStatus = useUpdateOrderStatus(id ?? '');
  const billPrefix = biz?.bill_prefix ?? 'BILL-';

  if (isLoading) {
    return (
      <div className="mx-auto max-w-5xl space-y-4">
        <div className="h-28 animate-pulse rounded-lg border bg-muted/40" />
        <div className="h-64 animate-pulse rounded-lg border bg-muted/40" />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="mx-auto max-w-5xl">
        <Card className="p-6 text-center">
          <p className="text-sm font-medium">
            {error instanceof Error ? error.message : t('common.loadError')}
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="mt-3"
            onClick={() => void refetch()}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            {t('common.retry')}
          </Button>
        </Card>
      </div>
    );
  }

  if (data.kind === 'supervisor') {
    const { event, menu } = data;
    return (
      <div className="mx-auto max-w-4xl space-y-4">
        <p className="text-xs text-muted-foreground">{t('orders.detail.supervisorNotice')}</p>

        <Card>
          <CardHeader className="space-y-2">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <CardTitle className="text-xl">{event.title || t('orders.title')}</CardTitle>
                <p className="mt-1 text-sm text-muted-foreground">
                  {formatDate(event.event_date)}
                  {event.event_time ? ` · ${formatTime(event.event_time)}` : ''}
                  {event.venue ? ` · ${event.venue}` : ''}
                </p>
              </div>
              <OrderStatusBadge status={event.status} />
            </div>
            <p className="text-xs text-muted-foreground">
              {t('orders.detail.guests')}: {t('orders.detail.estShort')}{' '}
              {event.est_guests ?? '—'} / {t('orders.detail.finalShort')}{' '}
              {event.final_guests ?? '—'}
            </p>
          </CardHeader>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t('orders.form.menuSection')}</CardTitle>
          </CardHeader>
          <CardContent>
            {menu.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t('common.noResults')}</p>
            ) : (
              <ul className="divide-y">
                {menu.map((item, idx) => (
                  <li
                    key={`${item.dish_id ?? item.dish_name ?? idx}`}
                    className="flex items-center justify-between py-2.5 text-sm"
                  >
                    <div>
                      <p className="font-medium">{item.dish_name || '—'}</p>
                      {item.name_gu && (
                        <p className="text-xs text-muted-foreground">{item.name_gu}</p>
                      )}
                    </div>
                    <span className="font-semibold tabular-nums">{item.quantity}</span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    );
  }

  const { event, financials, client, lines, extras } = data;
  const menuTotal = financials?.menu_total_paise ?? lines.reduce((s, l) => s + l.line_total_paise, 0);
  const extrasTotal = financials?.extras_paise ?? extras.reduce((s, x) => s + x.amount_paise, 0);
  const billTotal =
    financials?.bill_total_paise ?? Math.max(0, menuTotal + extrasTotal - event.discount_paise);

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button asChild variant="ghost" size="sm">
          <Link to="/orders">
            <ArrowLeft className="h-4 w-4" />
            {t('orders.backToOrders')}
          </Link>
        </Button>

        {canEdit && (
          <Button asChild size="sm">
            <Link to={`/orders/${event.id}/edit`}>
              <Pencil className="h-3.5 w-3.5" />
              {t('orders.editOrder')}
            </Link>
          </Button>
        )}
      </div>

      {/* Header card */}
      <Card>
        <CardContent className="space-y-4 pt-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs font-semibold text-primary">
                  {billPrefix}
                  {event.bill_no}
                </span>
                <OrderStatusBadge status={event.status} />
                <span className="text-xs text-muted-foreground">
                  {t(`orders.serviceTypes.${event.service_type}`)}
                </span>
              </div>
              <h1 className="text-2xl font-bold tracking-tight">
                {event.title || t('orders.title')}
              </h1>
              <p className="text-sm text-muted-foreground">
                {client ? `${client.name}${client.phone ? ` (${client.phone})` : ''} · ` : ''}
                {formatDate(event.event_date)}
                {event.event_time ? ` ${formatTime(event.event_time)}` : ''}
                {event.venue ? ` · ${event.venue}` : ''}
              </p>
            </div>

            {isOwner && (
              <div className="space-y-1 sm:w-44">
                <label className="text-xs font-medium text-muted-foreground">
                  {t('orders.form.statusSection')}
                </label>
                <select
                  aria-label={t('orders.form.statusSection')}
                  value={event.status}
                  disabled={updateStatus.isPending}
                  onChange={(e) =>
                    void updateStatus.mutate(e.target.value as EventStatus)
                  }
                  className="flex h-10 w-full rounded-md border border-input bg-background px-2.5 text-sm"
                >
                  {EVENT_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {t(`orders.statuses.${st}`)}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="grid grid-cols-3 gap-3 border-t pt-4">
            <div>
              <p className="text-xs text-muted-foreground">{t('orders.billTotal')}</p>
              <p className="text-lg font-bold tabular-nums">{formatINR(billTotal)}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">{t('orders.received')}</p>
              <p className="text-lg font-semibold tabular-nums text-emerald-700">
                {formatINR(financials?.received_paise ?? 0)}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">{t('orders.due')}</p>
              <p className="text-lg font-semibold tabular-nums">
                {formatINR(financials?.due_paise ?? billTotal)}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Tabs bar (Menu active + disabled placeholders) */}
      <div className="flex gap-1 overflow-x-auto border-b pb-px">
        <button
          type="button"
          className="shrink-0 border-b-2 border-primary px-3 py-2 text-sm font-medium text-primary"
        >
          {t('orders.detail.tabs.menu')}
        </button>
        {DISABLED_TABS.map((tab) => (
          <button
            key={tab}
            type="button"
            disabled
            title={t('orders.detail.comingSoon')}
            className="shrink-0 border-b-2 border-transparent px-3 py-2 text-sm font-medium text-muted-foreground/50 cursor-not-allowed"
          >
            {t(`orders.detail.tabs.${tab}`)} ({t('orders.detail.comingSoon')})
          </button>
        ))}
      </div>

      {/* Menu and pricing */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t('orders.detail.tabs.menu')}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {lines.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t('common.noResults')}</p>
          ) : (
            <div className="divide-y">
              {lines.map((line) => {
                const isLump =
                  line.pricing_mode === 'uchak_per_event' ||
                  line.pricing_mode === 'lump_sum';
                const label = line.dish_en ?? line.dish_name ?? '—';

                return (
                  <div
                    key={line.id}
                    className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <p className="font-medium">
                        {label}
                        {line.dish_gu ? ` (${line.dish_gu})` : ''}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {t(`settings.pricingRules.modes.${line.pricing_mode}`)}
                        {!isLump &&
                          ` · ${line.quantity} × ${formatINR(line.rate_paise)}`}
                        {line.pricing_mode === 'uchak_per_batch' && line.batch_size
                          ? ` (${t('orders.form.batchSize')}: ${line.batch_size})`
                          : ''}
                      </p>
                    </div>
                    <p className="font-semibold tabular-nums">
                      {formatINR(line.line_total_paise)}
                    </p>
                  </div>
                );
              })}
            </div>
          )}

          {extras.length > 0 && (
            <div className="border-t pt-3 space-y-1.5">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {t('orders.form.extrasSection')}
              </p>
              {extras.map((ex) => (
                <div key={ex.id} className="flex justify-between text-sm">
                  <span>{ex.label}</span>
                  <span className="tabular-nums">{formatINR(ex.amount_paise)}</span>
                </div>
              ))}
            </div>
          )}

          <div className="border-t pt-3 space-y-1 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">{t('orders.form.menuTotal')}</span>
              <span className="tabular-nums">{formatINR(menuTotal)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">{t('orders.form.extrasTotal')}</span>
              <span className="tabular-nums">{formatINR(extrasTotal)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">{t('orders.form.discount')}</span>
              <span className="tabular-nums">-{formatINR(event.discount_paise)}</span>
            </div>
            <div className="flex justify-between border-t pt-2 text-base font-bold">
              <span>{t('orders.billTotal')}</span>
              <span className="tabular-nums text-primary">{formatINR(billTotal)}</span>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
