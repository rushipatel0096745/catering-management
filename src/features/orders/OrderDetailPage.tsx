import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, IndianRupee, Pencil, Receipt, RefreshCw, FileText } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { MoneyText } from '@/components/common/MoneyText';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useAuth } from '@/features/auth/useAuth';
import { useBusinessSettings } from '@/features/settings/useSettings';
import { formatDate, formatTime } from '@/lib/format';
import {
  EVENT_STATUS_KEY,
  ORDER_TAB_KEY,
  PRICING_MODE_KEY,
  SERVICE_TYPE_KEY,
} from '@/lib/i18nKeys';
import { formatINR } from '@/lib/money';
import { cn } from '@/lib/utils';
import type { EventStatus } from '@/types/database';
import { BillTab } from './BillTab';
import { OrderExpensesTab } from './OrderExpensesTab';
import { OrderStaffTab } from './OrderStaffTab';
import { OrderStatusBadge } from './OrderStatusBadge';
import { OrderStockTab } from './OrderStockTab';
import { PaymentsTab } from './PaymentsTab';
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

type ActiveTab = 'menu' | 'payments' | 'expenses' | 'staff' | 'stock' | 'bill';

export function OrderDetailPage() {
  const { t } = useTranslation();
  const { id } = useParams<{ id: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = (searchParams.get('tab') as ActiveTab | null) ?? 'menu';
  const [activeTab, setActiveTabState] = useState<ActiveTab>(initialTab);
  const tabRefs = useRef<Partial<Record<ActiveTab, HTMLButtonElement | null>>>({});

  const setActiveTab = (tab: ActiveTab) => {
    setActiveTabState(tab);
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set('tab', tab);
        return next;
      },
      { replace: true },
    );
  };

  useEffect(() => {
    tabRefs.current[activeTab]?.scrollIntoView({
      behavior: 'smooth',
      inline: 'nearest',
      block: 'nearest',
    });
  }, [activeTab]);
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
    const topLevel = menu.filter((m) => !m.parent_line_id);
    const includesByParent = new Map<string, typeof menu>();
    for (const item of menu) {
      if (!item.parent_line_id) continue;
      const arr = includesByParent.get(item.parent_line_id) ?? [];
      arr.push(item);
      includesByParent.set(item.parent_line_id, arr);
    }

    const parentEntries = Array.from(includesByParent.entries());
    const attachedChildren = new Map<number, typeof menu>();
    const claimedParents = new Set<string>();

    topLevel.forEach((top, idx) => {
      if (topLevel.length === 1 && parentEntries.length === 1) {
        attachedChildren.set(idx, parentEntries[0][1]);
        claimedParents.add(parentEntries[0][0]);
        return;
      }
      const match = parentEntries.find(
        ([pid, children]) => !claimedParents.has(pid) && children[0]?.quantity === top.quantity,
      );
      if (match) {
        attachedChildren.set(idx, match[1]);
        claimedParents.add(match[0]);
      }
    });

    const unclaimedGroups = parentEntries.filter(([pid]) => !claimedParents.has(pid));

    return (
      <div className="mx-auto max-w-4xl space-y-4">
        <p className="text-xs text-muted-foreground">{t('orders.detail.supervisorNotice')}</p>

        <Card>
          <CardHeader className="space-y-2">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h1 className="text-xl font-bold">{event.title || t('orders.title')}</h1>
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
                {topLevel.map((item, idx) => {
                  const children = attachedChildren.get(idx) ?? [];
                  return (
                    <li
                      key={`${item.dish_id ?? item.dish_name ?? idx}`}
                      className="py-2.5 text-sm"
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="font-medium">{item.dish_name || '—'}</p>
                          {item.name_gu && (
                            <p className="text-xs text-muted-foreground">{item.name_gu}</p>
                          )}
                        </div>
                        <span className="font-semibold tabular-nums">{item.quantity}</span>
                      </div>
                      {children.length > 0 && (
                        <ul className="mt-1.5 list-disc space-y-0.5 pl-5 text-xs text-muted-foreground">
                          {children.map((ch, cIdx) => (
                            <li key={`${ch.dish_id ?? ch.dish_name ?? cIdx}`}>
                              {ch.dish_name || '—'}
                              {ch.name_gu ? ` (${ch.name_gu})` : ''}
                            </li>
                          ))}
                        </ul>
                      )}
                    </li>
                  );
                })}
                {unclaimedGroups.map(([pid, children]) => (
                  <li key={pid} className="py-2.5 text-sm">
                    <ul className="list-disc space-y-0.5 pl-5 text-xs text-muted-foreground">
                      {children.map((ch, cIdx) => (
                        <li key={`${ch.dish_id ?? ch.dish_name ?? cIdx}`}>
                          {ch.dish_name || '—'}
                          {ch.name_gu ? ` (${ch.name_gu})` : ''}
                        </li>
                      ))}
                    </ul>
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
                  {t(SERVICE_TYPE_KEY[event.service_type])}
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
                      {t(EVENT_STATUS_KEY[st])}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3 border-t pt-4 sm:grid-cols-4 lg:grid-cols-7">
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
            <div>
              <p className="text-xs text-muted-foreground">{t('orders.expensesTotal')}</p>
              <p className="text-lg font-semibold tabular-nums">
                {formatINR(financials?.expenses_paise ?? 0)}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">{t('orders.staffCostSoFar')}</p>
              <p className="text-lg font-semibold tabular-nums">
                {formatINR(financials?.staff_cost_paise ?? 0)}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">{t('orders.stockUsed')}</p>
              <p className="text-lg font-semibold tabular-nums">
                {formatINR(financials?.stock_cost_paise ?? 0)}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">{t('orders.profit')}</p>
              <p
                className={cn(
                  'text-lg font-bold tabular-nums',
                  (financials?.profit_paise ?? billTotal) >= 0
                    ? 'text-emerald-700'
                    : 'text-destructive',
                )}
              >
                {formatINR(financials?.profit_paise ?? billTotal)}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Sticky summary + quick actions */}
      <div className="sticky top-14 z-20 flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-card/95 px-3 py-2.5 shadow-sm backdrop-blur supports-[backdrop-filter]:bg-card/85">
        <div className="flex flex-wrap items-center gap-3 text-xs sm:text-sm">
          <OrderStatusBadge status={event.status} />
          <span>
            {t('orders.billTotal')}: <MoneyText paise={billTotal} />
          </span>
          <span>
            {t('orders.received')}: <MoneyText paise={financials?.received_paise ?? 0} tone="received" />
          </span>
          <span>
            {t('orders.due')}:{' '}
            <MoneyText
              paise={financials?.due_paise ?? billTotal}
              tone={(financials?.due_paise ?? billTotal) > 0 ? 'due' : 'default'}
            />
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Button type="button" size="sm" variant="outline" onClick={() => setActiveTab('payments')}>
            <IndianRupee className="h-3.5 w-3.5" />
            {t('orders.detail.tabs.payments')}
          </Button>
          <Button asChild size="sm" variant="outline">
            <Link to={`/expenses/new?eventId=${event.id}`}>
              <Receipt className="h-3.5 w-3.5" />
              {t('quickAdd.addExpense')}
            </Link>
          </Button>
          <Button type="button" size="sm" variant="outline" onClick={() => setActiveTab('bill')}>
            <FileText className="h-3.5 w-3.5" />
            {t('orders.detail.tabs.bill')}
          </Button>
        </div>
      </div>

      {/* Tabs bar (Menu, Payments, Expenses, Staff, Stock, Bill) */}
      <div className="flex gap-1 overflow-x-auto border-b pb-px">
        {(['menu', 'payments', 'expenses', ...(!isSupervisor ? (['staff'] as const) : []), 'stock'] as const).map((tab) => (
          <button
            key={tab}
            ref={(el) => {
              tabRefs.current[tab] = el;
            }}
            type="button"
            onClick={() => setActiveTab(tab)}
            className={cn(
              'shrink-0 min-h-11 border-b-2 px-3 py-2 text-sm font-medium cursor-pointer',
              activeTab === tab
                ? 'border-primary text-primary'
                : 'border-transparent text-muted-foreground hover:text-foreground',
            )}
          >
            {t(ORDER_TAB_KEY[tab])}
            {tab === 'menu' && lines.length > 0 ? ` (${lines.length})` : ''}
          </button>
        ))}

        <button
          ref={(el) => {
            tabRefs.current.bill = el;
          }}
          type="button"
          onClick={() => setActiveTab('bill')}
          className={cn(
            'shrink-0 min-h-11 border-b-2 px-3 py-2 text-sm font-medium cursor-pointer',
            activeTab === 'bill'
              ? 'border-primary text-primary'
              : 'border-transparent text-muted-foreground hover:text-foreground',
          )}
        >
          {t('orders.detail.tabs.bill')}
        </button>
      </div>

      {activeTab === 'payments' ? (
        <PaymentsTab
          eventId={event.id}
          billTotalPaise={billTotal}
          receivedPaise={financials?.received_paise ?? 0}
          duePaise={financials?.due_paise ?? billTotal}
        />
      ) : activeTab === 'expenses' ? (
        <OrderExpensesTab eventId={event.id} />
      ) : activeTab === 'staff' && !isSupervisor ? (
        <OrderStaffTab eventId={event.id} eventDate={event.event_date} />
      ) : activeTab === 'stock' ? (
        <OrderStockTab eventId={event.id} />
      ) : activeTab === 'bill' ? (
        <BillTab
          business={
            biz ?? {
              id: 1,
              business_name: 'My Catering',
              address: null,
              phone: null,
              logo_path: null,
              bill_prefix: 'BILL-',
              bill_footer: null,
              books_start_date: null,
              opening_cash_paise: 0,
              opening_bank_paise: 0,
              daily_event_limit: 2,
            }
          }
          event={event}
          client={client}
          lines={lines}
          extras={extras}
          menuTotalPaise={menuTotal}
          extrasTotalPaise={extrasTotal}
          billTotalPaise={billTotal}
          receivedPaise={financials?.received_paise ?? 0}
          duePaise={financials?.due_paise ?? billTotal}
        />
      ) : (
        /* Menu and pricing */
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
                        {t(PRICING_MODE_KEY[line.pricing_mode])}
                        {!isLump &&
                          ` · ${line.quantity} × ${formatINR(line.rate_paise)}`}
                        {line.pricing_mode === 'uchak_per_batch' && line.batch_size
                          ? ` (${t('orders.form.batchSize')}: ${line.batch_size})`
                          : ''}
                      </p>
                      {line.includes.length > 0 && (
                        <ul className="mt-1.5 list-disc space-y-0.5 pl-5 text-xs text-muted-foreground">
                          {line.includes.map((inc) => (
                            <li key={inc.id}>
                              {inc.dish_en ?? inc.dish_name ?? '—'}
                              {inc.dish_gu ? ` (${inc.dish_gu})` : ''}
                            </li>
                          ))}
                        </ul>
                      )}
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
      )}
    </div>
  );
}
