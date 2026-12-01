import { useEffect, useState } from 'react';
import { CalendarPlus, ExternalLink, MapPin, Pencil, Plus, Users, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { OrderStatusBadge } from '@/features/orders/OrderStatusBadge';
import { formatDate, formatTime } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { CalendarBlock } from '@/types/database';
import type { CalendarEventItem, DayStatusResult } from './calendarUtils';
import { DayAvailabilityAlert } from './DayAvailabilityAlert';
import { useDateAvailability, useRescheduleEvent } from './useCalendar';

interface DaySheetProps {
  date: string | null;
  events: CalendarEventItem[];
  blocks: CalendarBlock[];
  dayStatus: DayStatusResult;
  canEdit: boolean;
  onClose: () => void;
  onSelectEvent: (ev: CalendarEventItem) => void;
  onAddBlock: (date: string) => void;
  onEditBlock: (block: CalendarBlock) => void;
}

export function DaySheet({
  date,
  events,
  blocks,
  dayStatus,
  canEdit,
  onClose,
  onSelectEvent,
  onAddBlock,
  onEditBlock,
}: DaySheetProps) {
  const { t } = useTranslation();
  if (!date) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-t-2xl border bg-card p-4 shadow-lg sm:rounded-lg max-h-[85vh] overflow-y-auto space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold">{formatDate(date)}</h2>
            <p className="text-xs text-muted-foreground">
              {dayStatus.status === 'blocked'
                ? t('calendar.status.blocked', { title: dayStatus.blockTitle })
                : dayStatus.status === 'overbooked'
                  ? t('calendar.status.overbooked', { count: dayStatus.count, limit: dayStatus.limit })
                  : dayStatus.status === 'full'
                    ? t('calendar.status.full', { count: dayStatus.count, limit: dayStatus.limit })
                    : t('calendar.status.free', { count: dayStatus.count, limit: dayStatus.limit })}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('common.close')}
            className="flex h-11 w-11 items-center justify-center rounded-md hover:bg-muted cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {blocks.length > 0 && (
          <div className="space-y-2">
            {blocks.map((b) => (
              <div
                key={b.id}
                className="flex items-center justify-between gap-2 rounded-md border border-slate-300 bg-slate-100 p-3 text-sm"
              >
                <div className="min-w-0">
                  <p className="font-medium text-slate-900">{b.title}</p>
                  {b.notes && <p className="text-xs text-slate-600">{b.notes}</p>}
                </div>
                {canEdit && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="min-h-11"
                    onClick={() => onEditBlock(b)}
                  >
                    <Pencil className="h-4 w-4" />
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}

        {events.length === 0 ? (
          <p className="py-4 text-center text-sm text-muted-foreground">
            {t('calendar.noEventsOnDay')}
          </p>
        ) : (
          <div className="space-y-2">
            {events.map((ev) => {
              const guests = ev.final_guests ?? ev.est_guests;
              return (
                <button
                  key={ev.id}
                  type="button"
                  onClick={() => onSelectEvent(ev)}
                  className={cn(
                    'flex w-full min-h-11 items-center justify-between gap-3 rounded-md border p-3 text-left hover:bg-muted/50 cursor-pointer',
                    ev.status === 'cancelled' && 'opacity-60 line-through',
                  )}
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      {ev.event_time && (
                        <span className="text-xs font-medium text-muted-foreground">
                          {formatTime(ev.event_time)}
                        </span>
                      )}
                      <span className="font-medium truncate">
                        {ev.title || ev.client_name || ev.event_type || t('orders.untitled')}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                      {ev.venue && <span>{ev.venue}</span>}
                      {guests != null && (
                        <span>{t('calendar.guestsCount', { count: guests })}</span>
                      )}
                    </div>
                  </div>
                  <OrderStatusBadge status={ev.status} />
                </button>
              );
            })}
          </div>
        )}

        {canEdit && (
          <div className="flex flex-wrap gap-2 pt-2 border-t">
            <Button asChild className="min-h-11 flex-1">
              <Link to={`/orders/new?date=${date}`}>
                <Plus className="mr-1.5 h-4 w-4" />
                {t('calendar.newOrderOnDate')}
              </Link>
            </Button>
            <Button
              type="button"
              variant="outline"
              className="min-h-11 flex-1"
              onClick={() => onAddBlock(date)}
            >
              <CalendarPlus className="mr-1.5 h-4 w-4" />
              {t('calendar.block.blockThisDate')}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

interface EventSummaryDialogProps {
  event: CalendarEventItem | null;
  canEdit: boolean;
  onClose: () => void;
}

export function EventSummaryDialog({ event, canEdit, onClose }: EventSummaryDialogProps) {
  const { t } = useTranslation();
  const reschedule = useRescheduleEvent();
  const [newDate, setNewDate] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);

  useEffect(() => {
    if (event) setNewDate(event.event_date);
  }, [event]);

  const dateChanged = Boolean(event && newDate && newDate !== event.event_date);
  const availability = useDateAvailability(
    canEdit && dateChanged ? newDate : undefined,
    event?.id,
  );

  if (!event) return null;

  const guests = event.final_guests ?? event.est_guests;
  const projected = availability.data?.projectedStatus;
  const showWarning =
    projected && (projected.status === 'full' || projected.status === 'overbooked' || projected.status === 'blocked');

  async function handleConfirmReschedule() {
    if (!event || !newDate) return;
    await reschedule.mutateAsync({ id: event.id, event_date: newDate });
    setConfirmOpen(false);
    onClose();
  }

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center sm:p-4"
        onClick={onClose}
      >
        <div
          className="w-full max-w-md rounded-t-2xl border bg-card p-4 shadow-lg sm:rounded-lg space-y-4"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-semibold">
                  {event.title || event.client_name || event.event_type || t('orders.untitled')}
                </h2>
                <OrderStatusBadge status={event.status} />
              </div>
              {event.client_name && (
                <p className="text-sm text-muted-foreground">{event.client_name}</p>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={t('common.close')}
              className="flex h-11 w-11 items-center justify-center rounded-md hover:bg-muted cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="space-y-2 text-sm">
            <p>
              <span className="text-muted-foreground">{t('common.date')}: </span>
              <span className="font-medium">
                {formatDate(event.event_date)}
                {event.event_time ? ` · ${formatTime(event.event_time)}` : ''}
              </span>
            </p>
            {event.venue && (
              <p className="flex items-center gap-1.5">
                <MapPin className="h-4 w-4 text-muted-foreground shrink-0" />
                <span>{event.venue}</span>
              </p>
            )}
            {guests != null && (
              <p className="flex items-center gap-1.5">
                <Users className="h-4 w-4 text-muted-foreground shrink-0" />
                <span>{t('calendar.guestsCount', { count: guests })}</span>
              </p>
            )}
          </div>

          <Button asChild className="w-full min-h-11">
            <Link to={`/orders/${event.id}`}>
              <ExternalLink className="mr-1.5 h-4 w-4" />
              {t('calendar.openOrder')}
            </Link>
          </Button>

          {canEdit && (
            <div className="space-y-3 border-t pt-3">
              <Label htmlFor="reschedule-date">{t('calendar.reschedule.label')}</Label>
              <div className="flex gap-2">
                <Input
                  id="reschedule-date"
                  type="date"
                  value={newDate}
                  onChange={(e) => setNewDate(e.target.value)}
                  className="min-h-11"
                />
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-11 shrink-0"
                  disabled={!dateChanged || reschedule.isPending}
                  onClick={() => setConfirmOpen(true)}
                >
                  {t('common.save')}
                </Button>
              </div>
              {dateChanged && availability.data && (
                <DayAvailabilityAlert
                  date={newDate}
                  statusResult={availability.data.projectedStatus}
                  otherOrders={availability.data.otherOrders}
                />
              )}
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={t('calendar.reschedule.confirmTitle')}
        description={
          showWarning
            ? t('calendar.reschedule.confirmWarning', { date: formatDate(newDate) })
            : t('calendar.reschedule.confirmDesc', { date: formatDate(newDate) })
        }
        loading={reschedule.isPending}
        onConfirm={handleConfirmReschedule}
      />
    </>
  );
}
