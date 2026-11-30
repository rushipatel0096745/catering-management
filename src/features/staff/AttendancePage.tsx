import { useEffect, useMemo, useState } from 'react';
import { Check, CheckCheck, Minus, Plus, Save, Search } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/features/auth/useAuth';
import { formatDate } from '@/lib/format';
import { cn } from '@/lib/utils';
import {
  useAttendanceEvents,
  useEventAttendance,
  useSaveAttendance,
} from './useAttendance';
import { useStaffList } from './useStaff';

export function AttendancePage() {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const profile = useAuth((s) => s.profile);
  const role = profile?.role;
  const isSupervisor = role === 'supervisor';
  const canWrite = role === 'owner' || role === 'manager' || role === 'supervisor';

  const { data: events = [], isLoading: eventsLoading } = useAttendanceEvents(isSupervisor);
  const { data: staffList = [], isLoading: staffLoading } = useStaffList(isSupervisor);

  const paramEventId = searchParams.get('eventId') ?? '';
  const [selectedEventId, setSelectedEventId] = useState(paramEventId);

  useEffect(() => {
    if (!selectedEventId && events.length > 0) {
      setSelectedEventId(events[0].id);
    }
  }, [events, selectedEventId]);

  const activeStaff = useMemo(
    () => staffList.filter((s) => s.active),
    [staffList],
  );

  const staffTypes = useMemo(() => {
    const set = new Set<string>();
    for (const s of activeStaff) {
      if (s.staff_type) set.add(s.staff_type);
    }
    return Array.from(set).sort();
  }, [activeStaff]);

  const { data: existingRows = [], isLoading: attLoading } =
    useEventAttendance(selectedEventId || undefined);
  const saveAttendance = useSaveAttendance(selectedEventId);

  // Local draft map: staff_id -> units (present if in map)
  const [draft, setDraft] = useState<Map<string, number>>(new Map());
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');

  useEffect(() => {
    const next = new Map<string, number>();
    for (const row of existingRows) {
      next.set(row.staff_id, Number(row.units));
    }
    setDraft(next);
  }, [existingRows, selectedEventId]);

  const markerSummary = useMemo(() => {
    const names = new Set<string>();
    for (const row of existingRows) {
      if (row.profiles?.full_name) {
        names.add(row.profiles.full_name);
      } else if (row.marked_by && row.marked_by === profile?.id && profile?.full_name) {
        names.add(profile.full_name);
      }
    }
    return Array.from(names);
  }, [existingRows, profile?.id, profile?.full_name]);

  const existingByStaff = useMemo(() => {
    const m = new Map<string, { markerName: string | null }>();
    for (const r of existingRows) {
      const markerName =
        r.profiles?.full_name ??
        (r.marked_by && r.marked_by === profile?.id ? profile.full_name : null);
      m.set(r.staff_id, { markerName });
    }
    return m;
  }, [existingRows, profile?.id, profile?.full_name]);

  const filteredStaff = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activeStaff.filter((s) => {
      if (typeFilter !== 'all' && s.staff_type !== typeFilter) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        (s.staff_type?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [activeStaff, search, typeFilter]);

  const togglePresent = (staffId: string) => {
    if (!canWrite) return;
    setDraft((prev) => {
      const next = new Map(prev);
      if (next.has(staffId)) {
        next.delete(staffId);
      } else {
        next.set(staffId, 1);
      }
      return next;
    });
  };

  const adjustUnits = (staffId: string, delta: number) => {
    if (!canWrite) return;
    setDraft((prev) => {
      const next = new Map(prev);
      const current = next.get(staffId) ?? 1;
      const updated = Math.max(0.5, Math.round((current + delta) * 2) / 2);
      next.set(staffId, updated);
      return next;
    });
  };

  const markAllPresent = () => {
    if (!canWrite) return;
    setDraft((prev) => {
      const next = new Map(prev);
      for (const s of filteredStaff) {
        if (!next.has(s.id)) next.set(s.id, 1);
      }
      return next;
    });
  };

  const handleEventChange = (id: string) => {
    setSelectedEventId(id);
    if (id) {
      setSearchParams({ eventId: id }, { replace: true });
    }
  };

  const handleSave = async () => {
    if (!selectedEventId || !canWrite) return;
    const present = Array.from(draft.entries()).map(([staff_id, units]) => ({
      staff_id,
      units,
    }));
    const removeStaffIds = existingRows
      .map((r) => r.staff_id)
      .filter((id) => !draft.has(id));

    await saveAttendance.mutateAsync({
      present,
      removeStaffIds,
      markedBy: profile?.id ?? null,
    });
  };

  const presentCount = draft.size;
  const totalUnits = Array.from(draft.values()).reduce((sum, u) => sum + u, 0);
  const loading = eventsLoading || staffLoading || attLoading;

  return (
    <div className="mx-auto max-w-4xl space-y-4 pb-20 md:pb-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{t('attendance.title')}</h1>
          <p className="text-xs text-muted-foreground">
            {canWrite ? t('attendance.subtitle') : t('attendance.readOnlyNotice')}
          </p>
        </div>
        {canWrite && selectedEventId && (
          <Button
            type="button"
            size="lg"
            onClick={() => void handleSave()}
            disabled={saveAttendance.isPending || loading}
            className="min-h-11"
          >
            <Save className="h-4 w-4" />
            {saveAttendance.isPending ? t('common.saving') : t('attendance.save')}
          </Button>
        )}
      </div>

      {/* Event picker */}
      <Card>
        <CardContent className="space-y-3 p-4">
          <label htmlFor="attendance-event" className="block text-sm font-medium">
            {t('attendance.selectEvent')}
          </label>
          <select
            id="attendance-event"
            value={selectedEventId}
            onChange={(e) => handleEventChange(e.target.value)}
            className="h-11 w-full rounded-md border border-input bg-background px-3 text-sm"
          >
            {events.length === 0 && (
              <option value="">{t('attendance.noEvents')}</option>
            )}
            {events.map((ev) => (
              <option key={ev.id} value={ev.id}>
                {formatDate(ev.event_date)} — {ev.title || ev.event_type || t('orders.untitled')}
                {ev.venue ? ` (${ev.venue})` : ''}
              </option>
            ))}
          </select>

          {selectedEventId && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
              <span>
                {t('attendance.summary', {
                  present: presentCount,
                  total: activeStaff.length,
                  units: totalUnits,
                })}
              </span>
              {markerSummary.length > 0 && (
                <span>
                  {t('attendance.markedBy', { names: markerSummary.join(', ') })}
                </span>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Search, filter, quick action */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('staff.searchPlaceholder')}
            className="h-11 pl-9"
          />
        </div>
        <select
          aria-label={t('staff.staffType')}
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="h-11 rounded-md border border-input bg-background px-3 text-sm"
        >
          <option value="all">{t('staff.allTypes')}</option>
          {staffTypes.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>
        {canWrite && (
          <Button
            type="button"
            variant="outline"
            onClick={markAllPresent}
            className="h-11 shrink-0"
          >
            <CheckCheck className="h-4 w-4" />
            {t('attendance.markAllPresent')}
          </Button>
        )}
      </div>

      {/* Staff list with large touch targets */}
      {loading ? (
        <div className="space-y-2">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-16 animate-pulse rounded-lg border bg-muted/40" />
          ))}
        </div>
      ) : filteredStaff.length === 0 ? (
        <Card>
          <CardContent className="p-6 text-center text-sm text-muted-foreground">
            {t('staff.empty')}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {filteredStaff.map((member) => {
            const units = draft.get(member.id);
            const isPresent = units !== undefined;
            const existing = existingByStaff.get(member.id);

            return (
              <div
                key={member.id}
                className={cn(
                  'flex items-center justify-between gap-3 rounded-lg border p-3 transition-colors',
                  isPresent ? 'border-primary/50 bg-primary/5' : 'bg-card',
                )}
              >
                <button
                  type="button"
                  disabled={!canWrite}
                  onClick={() => togglePresent(member.id)}
                  className="flex min-h-11 flex-1 items-center gap-3 text-left cursor-pointer disabled:cursor-default"
                >
                  <span
                    className={cn(
                      'flex h-7 w-7 shrink-0 items-center justify-center rounded-md border',
                      isPresent
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-input bg-background',
                    )}
                  >
                    {isPresent && <Check className="h-4 w-4" />}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate font-medium">{member.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {member.staff_type || '—'}
                      {existing?.markerName ? ` · ${existing.markerName}` : ''}
                    </p>
                  </div>
                </button>

                {isPresent && (
                  <div className="flex shrink-0 items-center gap-1.5">
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      disabled={!canWrite || units <= 0.5}
                      onClick={() => adjustUnits(member.id, -0.5)}
                      className="h-10 w-10"
                      aria-label={t('attendance.decreaseUnits')}
                    >
                      <Minus className="h-4 w-4" />
                    </Button>
                    <span className="w-11 text-center text-sm font-semibold tabular-nums">
                      {units}
                    </span>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      disabled={!canWrite}
                      onClick={() => adjustUnits(member.id, 0.5)}
                      className="h-10 w-10"
                      aria-label={t('attendance.increaseUnits')}
                    >
                      <Plus className="h-4 w-4" />
                    </Button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Sticky mobile save bar */}
      {canWrite && selectedEventId && (
        <div className="fixed right-0 bottom-16 left-0 z-20 border-t bg-background/95 p-3 backdrop-blur md:hidden">
          <Button
            type="button"
            size="lg"
            onClick={() => void handleSave()}
            disabled={saveAttendance.isPending || loading}
            className="h-12 w-full"
          >
            <Save className="h-4 w-4" />
            {saveAttendance.isPending
              ? t('common.saving')
              : `${t('attendance.save')} (${presentCount})`}
          </Button>
        </div>
      )}
    </div>
  );
}
