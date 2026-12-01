import { useMemo, useState } from 'react';
import {
  Ban,
  ChevronLeft,
  ChevronRight,
  Printer,
  Share2,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { PageHeader } from '@/components/common/PageHeader';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/features/auth/useAuth';
import { formatDate, formatTime } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useToastStore } from '@/stores/toast';
import { useUiStore, type CalendarViewMode } from '@/stores/ui';
import type { CalendarBlock, EventStatus } from '@/types/database';
import { BlockFormDialog } from './BlockFormDialog';
import { DaySheet, EventSummaryDialog } from './CalendarDialogs';
import {
  addDaysIso,
  addMonthsYm,
  buildMonthGrid,
  buildWeekDays,
  buildWeekShareText,
  findBlockForDate,
  getDayStatus,
  isDateInBlock,
  parseIsoDate,
  todayIsoLocal,
  type CalendarEventItem,
} from './calendarUtils';
import { useCalendarBlocks, useCalendarEvents, useDailyEventLimit } from './useCalendar';

const CHIP_STATUS_CLASS: Record<EventStatus, string> = {
  enquiry: 'bg-slate-100 text-slate-800 border-slate-200',
  quotation: 'bg-amber-100 text-amber-800 border-amber-200',
  confirmed: 'bg-blue-100 text-blue-800 border-blue-200',
  in_progress: 'bg-purple-100 text-purple-800 border-purple-200',
  completed: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  settled: 'bg-green-100 text-green-900 border-green-200',
  cancelled: 'bg-red-50 text-red-700 border-red-200 line-through opacity-60',
};

const VIEW_LABEL_KEY: Record<CalendarViewMode, string> = {
  month: 'calendar.views.month',
  week: 'calendar.views.week',
  agenda: 'calendar.views.agenda',
};

const DAY_CELL_CLASS = {
  available: 'bg-card',
  free: 'bg-card',
  full: 'bg-amber-50 border-amber-300',
  overbooked: 'bg-red-50 border-red-300',
  blocked: 'bg-slate-100 border-slate-300',
} as const;

export function CalendarPage() {
  const { t, i18n } = useTranslation();
  const [searchParams] = useSearchParams();
  const role = useAuth((s) => s.profile?.role);
  const canEdit = role === 'owner' || role === 'manager';
  const toastSuccess = useToastStore((s) => s.success);

  const savedView = useUiStore((s) => s.calendarView);
  const setSavedView = useUiStore((s) => s.setCalendarView);
  const weekStart = useUiStore((s) => s.calendarWeekStart);
  const setWeekStart = useUiStore((s) => s.setCalendarWeekStart);

  const view: CalendarViewMode =
    savedView ?? (typeof window !== 'undefined' && window.innerWidth < 768 ? 'agenda' : 'month');

  const initialDate = searchParams.get('date');
  const today = todayIsoLocal();
  const [anchorDate, setAnchorDate] = useState<string>(
    initialDate && /^\d{4}-\d{2}-\d{2}$/.test(initialDate) ? initialDate : today,
  );
  const [showCancelled, setShowCancelled] = useState(false);

  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<CalendarEventItem | null>(null);
  const [blockDialogOpen, setBlockDialogOpen] = useState(false);
  const [blockInitialDate, setBlockInitialDate] = useState(today);
  const [editingBlock, setEditingBlock] = useState<CalendarBlock | null>(null);

  const { year, month } = parseIsoDate(anchorDate);
  const currentYm = `${year}-${String(month).padStart(2, '0')}`;

  const monthWeeks = useMemo(
    () => buildMonthGrid(year, month, weekStart),
    [year, month, weekStart],
  );
  const weekDays = useMemo(
    () => buildWeekDays(anchorDate, weekStart),
    [anchorDate, weekStart],
  );
  const agendaDays = useMemo(
    () => Array.from({ length: 30 }, (_, i) => addDaysIso(anchorDate, i)),
    [anchorDate],
  );

  // Visible range + 2-day margin
  const [rangeFrom, rangeTo] = useMemo(() => {
    if (view === 'month') {
      const first = monthWeeks[0][0];
      const last = monthWeeks[monthWeeks.length - 1][6];
      return [addDaysIso(first, -2), addDaysIso(last, 2)];
    }
    if (view === 'week') {
      return [addDaysIso(weekDays[0], -2), addDaysIso(weekDays[6], 2)];
    }
    return [addDaysIso(agendaDays[0], -2), addDaysIso(agendaDays[agendaDays.length - 1], 2)];
  }, [view, monthWeeks, weekDays, agendaDays]);

  const eventsQuery = useCalendarEvents(rangeFrom, rangeTo);
  const blocksQuery = useCalendarBlocks(rangeFrom, rangeTo);
  const limitQuery = useDailyEventLimit();

  const dailyLimit = limitQuery.data ?? 2;
  const blocks = blocksQuery.data ?? [];
  const allEvents = eventsQuery.data ?? [];

  const eventsByDate = useMemo(() => {
    const map = new Map<string, CalendarEventItem[]>();
    for (const ev of allEvents) {
      const list = map.get(ev.event_date) ?? [];
      list.push(ev);
      map.set(ev.event_date, list);
    }
    return map;
  }, [allEvents]);

  function getDayData(iso: string) {
    const dayAll = eventsByDate.get(iso) ?? [];
    const nonCancelledCount = dayAll.filter((e) => e.status !== 'cancelled').length;
    const visible = showCancelled ? dayAll : dayAll.filter((e) => e.status !== 'cancelled');
    const dayBlocks = blocks.filter((b) => isDateInBlock(iso, b));
    const status = getDayStatus(nonCancelledCount, dailyLimit, dayBlocks[0] ?? null);
    return { visible, dayBlocks, status };
  }

  function stepNav(dir: -1 | 1) {
    if (view === 'month') {
      setAnchorDate(`${addMonthsYm(currentYm, dir)}-01`);
    } else if (view === 'week') {
      setAnchorDate(addDaysIso(anchorDate, dir * 7));
    } else {
      setAnchorDate(addDaysIso(anchorDate, dir * 14));
    }
  }

  async function handleShareWeek() {
    const text = buildWeekShareText(weekDays, eventsByDate, {
      header: t('calendar.shareHeader', {
        from: formatDate(weekDays[0]),
        to: formatDate(weekDays[6]),
      }),
      empty: t('calendar.noEventsThisWeek'),
      untitled: t('orders.untitled'),
      guests: (n) => t('calendar.guestsCount', { count: n }),
    });

    if (navigator.share) {
      try {
        await navigator.share({ text });
        return;
      } catch {
        // fallback to wa.me if user cancelled or unsupported
      }
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
    toastSuccess(t('calendar.shareOpened'));
  }

  const weekdayLabels = useMemo(() => {
    const baseSun = ['2026-11-29', '2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05'];
    const ordered = weekStart === 0 ? baseSun : [...baseSun.slice(1), baseSun[0]];
    const fmt = new Intl.DateTimeFormat(i18n.language, { weekday: 'short' });
    return ordered.map((iso) => {
      const p = parseIsoDate(iso);
      return fmt.format(new Date(p.year, p.month - 1, p.day));
    });
  }, [weekStart, i18n.language]);

  const monthNames = useMemo(() => {
    const fmt = new Intl.DateTimeFormat(i18n.language, { month: 'long' });
    return Array.from({ length: 12 }, (_, idx) => fmt.format(new Date(2026, idx, 1)));
  }, [i18n.language]);

  const yearOptions = Array.from({ length: 7 }, (_, i) => year - 2 + i);
  const selectedDayData = selectedDay ? getDayData(selectedDay) : null;

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <div className="no-print">
        <PageHeader title={t('nav.calendar')} />
      </div>
      <div className="hidden print:block text-center text-lg font-bold">
        {monthNames[month - 1]} {year}
      </div>

      {/* Header */}
      <div className="no-print flex flex-col gap-3 rounded-lg border bg-card p-3 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="min-h-11 min-w-11"
              onClick={() => stepNav(-1)}
              aria-label={t('calendar.prev')}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="min-h-11"
              onClick={() => setAnchorDate(today)}
            >
              {t('calendar.today')}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="min-h-11 min-w-11"
              onClick={() => stepNav(1)}
              aria-label={t('calendar.next')}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>

            <select
              aria-label={t('calendar.month')}
              value={month}
              onChange={(e) =>
                setAnchorDate(`${year}-${String(Number(e.target.value)).padStart(2, '0')}-01`)
              }
              className="h-11 rounded-md border border-input bg-background px-2 text-sm font-medium"
            >
              {monthNames.map((name, idx) => (
                <option key={name} value={idx + 1}>
                  {name}
                </option>
              ))}
            </select>
            <select
              aria-label={t('calendar.year')}
              value={year}
              onChange={(e) =>
                setAnchorDate(`${e.target.value}-${String(month).padStart(2, '0')}-01`)
              }
              className="h-11 rounded-md border border-input bg-background px-2 text-sm font-medium"
            >
              {yearOptions.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(['month', 'week', 'agenda'] as CalendarViewMode[]).map((v) => (
              <Button
                key={v}
                type="button"
                variant={view === v ? 'default' : 'outline'}
                size="sm"
                className="min-h-11"
                onClick={() => setSavedView(v)}
              >
                {t(VIEW_LABEL_KEY[v])}
              </Button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-2 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex min-h-11 items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={showCancelled}
                onChange={(e) => setShowCancelled(e.target.checked)}
                className="h-4 w-4"
              />
              <span>{t('calendar.showCancelled')}</span>
            </label>

            <select
              aria-label={t('calendar.weekStartsOn')}
              value={weekStart}
              onChange={(e) => setWeekStart(Number(e.target.value) as 0 | 1)}
              className="h-11 rounded-md border border-input bg-background px-2 text-xs"
            >
              <option value={0}>{t('calendar.startSunday')}</option>
              <option value={1}>{t('calendar.startMonday')}</option>
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canEdit && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="min-h-11"
                onClick={() => {
                  setEditingBlock(null);
                  setBlockInitialDate(anchorDate);
                  setBlockDialogOpen(true);
                }}
              >
                <Ban className="mr-1.5 h-3.5 w-3.5" />
                {t('calendar.block.addButton')}
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="min-h-11"
              onClick={() => void handleShareWeek()}
            >
              <Share2 className="mr-1.5 h-3.5 w-3.5" />
              {t('calendar.shareWeek')}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="min-h-11 hidden sm:inline-flex"
              onClick={() => window.print()}
            >
              <Printer className="mr-1.5 h-3.5 w-3.5" />
              {t('calendar.print')}
            </Button>
          </div>
        </div>
      </div>

      {/* Month View */}
      {view === 'month' && (
        <div className="overflow-x-auto rounded-lg border bg-card">
          <div className="grid grid-cols-7 border-b bg-muted/40 text-center text-xs font-semibold">
            {weekdayLabels.map((label) => (
              <div key={label} className="py-2">
                {label}
              </div>
            ))}
          </div>
          <div className="divide-y">
            {monthWeeks.map((week) => (
              <div key={week[0]} className="grid grid-cols-7 divide-x">
                {week.map((iso) => {
                  const p = parseIsoDate(iso);
                  const isCurrentMonth = p.month === month;
                  const isToday = iso === today;
                  const { visible, dayBlocks, status } = getDayData(iso);
                  const block = findBlockForDate(iso, dayBlocks);

                  return (
                    <div
                      key={iso}
                      role="button"
                      tabIndex={0}
                      onClick={() => setSelectedDay(iso)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') setSelectedDay(iso);
                      }}
                      className={cn(
                        'min-h-24 p-1.5 text-left transition-colors hover:bg-muted/30 cursor-pointer flex flex-col gap-1',
                        DAY_CELL_CLASS[status.status],
                        !isCurrentMonth && 'opacity-45',
                      )}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span
                          className={cn(
                            'inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-medium',
                            isToday && 'bg-primary text-primary-foreground',
                          )}
                        >
                          {p.day}
                        </span>
                        {status.count > 0 && (
                          <span
                            className={cn(
                              'rounded px-1 text-[10px] font-semibold',
                              status.status === 'overbooked'
                                ? 'bg-red-200 text-red-900'
                                : status.status === 'full'
                                  ? 'bg-amber-200 text-amber-900'
                                  : 'bg-muted text-muted-foreground',
                            )}
                          >
                            {status.count}
                          </span>
                        )}
                      </div>

                      {block && (
                        <div className="truncate rounded bg-slate-300/80 px-1 py-0.5 text-[10px] font-medium text-slate-900">
                          {block.title}
                        </div>
                      )}

                      <div className="space-y-0.5">
                        {visible.slice(0, 3).map((ev) => {
                          const guests = ev.final_guests ?? ev.est_guests;
                          return (
                            <button
                              key={ev.id}
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedEvent(ev);
                              }}
                              className={cn(
                                'block w-full truncate rounded border px-1 py-0.5 text-left text-[11px] cursor-pointer',
                                CHIP_STATUS_CLASS[ev.status],
                              )}
                            >
                              {ev.event_time ? `${formatTime(ev.event_time)} ` : ''}
                              {ev.title || ev.client_name || t('orders.untitled')}
                              {guests ? ` (${guests})` : ''}
                            </button>
                          );
                        })}
                        {visible.length > 3 && (
                          <div className="text-[10px] font-medium text-muted-foreground">
                            +{visible.length - 3}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Week View */}
      {view === 'week' && (
        <div className="grid grid-cols-1 gap-2 md:grid-cols-7">
          {weekDays.map((iso, idx) => {
            const { visible, dayBlocks, status } = getDayData(iso);
            return (
              <div
                key={iso}
                className={cn('rounded-lg border p-2 space-y-2', DAY_CELL_CLASS[status.status])}
              >
                <button
                  type="button"
                  onClick={() => setSelectedDay(iso)}
                  className="flex w-full min-h-11 items-center justify-between text-left font-semibold text-sm cursor-pointer"
                >
                  <span>
                    {weekdayLabels[idx]} {formatDate(iso).slice(0, 5)}
                  </span>
                  {status.count > 0 && (
                    <span className="rounded bg-muted px-1.5 py-0.5 text-xs">{status.count}</span>
                  )}
                </button>
                {dayBlocks.map((b) => (
                  <div key={b.id} className="rounded bg-slate-300/80 px-2 py-1 text-xs font-medium">
                    {b.title}
                  </div>
                ))}
                <div className="space-y-1.5">
                  {visible.map((ev) => {
                    const guests = ev.final_guests ?? ev.est_guests;
                    return (
                      <button
                        key={ev.id}
                        type="button"
                        onClick={() => setSelectedEvent(ev)}
                        className={cn(
                          'w-full min-h-11 rounded border p-2 text-left text-xs space-y-0.5 cursor-pointer',
                          CHIP_STATUS_CLASS[ev.status],
                        )}
                      >
                        <div className="font-semibold truncate">
                          {ev.title || ev.client_name || t('orders.untitled')}
                        </div>
                        <div className="opacity-80">
                          {ev.event_time ? formatTime(ev.event_time) : ''}
                          {guests ? ` · ${t('calendar.guestsCount', { count: guests })}` : ''}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Agenda View */}
      {view === 'agenda' && (
        <div className="space-y-2">
          {agendaDays.map((iso) => {
            const { visible, dayBlocks, status } = getDayData(iso);
            if (visible.length === 0 && dayBlocks.length === 0 && iso !== today) return null;
            return (
              <div
                key={iso}
                className={cn('rounded-lg border p-3 space-y-2', DAY_CELL_CLASS[status.status])}
              >
                <button
                  type="button"
                  onClick={() => setSelectedDay(iso)}
                  className="flex w-full min-h-11 items-center justify-between text-left cursor-pointer"
                >
                  <span className="font-semibold text-sm">
                    {formatDate(iso)} {iso === today ? `· ${t('calendar.today')}` : ''}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {status.status === 'blocked'
                      ? dayBlocks[0]?.title
                      : `${status.count}/${status.limit}`}
                  </span>
                </button>
                {dayBlocks.map((b) => (
                  <div key={b.id} className="rounded bg-slate-200 px-2.5 py-1.5 text-xs font-medium">
                    {b.title}
                  </div>
                ))}
                {visible.map((ev) => {
                  const guests = ev.final_guests ?? ev.est_guests;
                  return (
                    <button
                      key={ev.id}
                      type="button"
                      onClick={() => setSelectedEvent(ev)}
                      className={cn(
                        'flex w-full min-h-11 items-center justify-between gap-2 rounded border p-2.5 text-left text-sm cursor-pointer',
                        CHIP_STATUS_CLASS[ev.status],
                      )}
                    >
                      <div className="min-w-0">
                        <p className="font-medium truncate">
                          {ev.event_time ? `${formatTime(ev.event_time)} · ` : ''}
                          {ev.title || ev.client_name || t('orders.untitled')}
                        </p>
                        {ev.venue && <p className="text-xs opacity-80 truncate">{ev.venue}</p>}
                      </div>
                      {guests != null && (
                        <span className="shrink-0 text-xs">
                          {t('calendar.guestsCount', { count: guests })}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>
      )}

      <DaySheet
        date={selectedDay}
        events={selectedDayData?.visible ?? []}
        blocks={selectedDayData?.dayBlocks ?? []}
        dayStatus={selectedDayData?.status ?? getDayStatus(0, dailyLimit)}
        canEdit={canEdit}
        onClose={() => setSelectedDay(null)}
        onSelectEvent={(ev) => {
          setSelectedDay(null);
          setSelectedEvent(ev);
        }}
        onAddBlock={(d) => {
          setSelectedDay(null);
          setEditingBlock(null);
          setBlockInitialDate(d);
          setBlockDialogOpen(true);
        }}
        onEditBlock={(b) => {
          setSelectedDay(null);
          setEditingBlock(b);
          setBlockInitialDate(b.start_date);
          setBlockDialogOpen(true);
        }}
      />

      <EventSummaryDialog
        event={selectedEvent}
        canEdit={canEdit}
        onClose={() => setSelectedEvent(null)}
      />

      <BlockFormDialog
        open={blockDialogOpen}
        onOpenChange={setBlockDialogOpen}
        initialDate={blockInitialDate}
        block={editingBlock}
      />
    </div>
  );
}
