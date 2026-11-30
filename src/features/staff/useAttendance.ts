import { useQuery } from '@tanstack/react-query';
import { useCrudMutation } from '@/hooks/useCrudMutation';
import { supabase } from '@/lib/supabase';
import type { Attendance, EventStatus } from '@/types/database';

export const attendanceKeys = {
  all: ['attendance'] as const,
  events: ['attendance', 'events'] as const,
  byEvent: (eventId: string) => ['attendance', eventId] as const,
};

export interface AttendanceEventOption {
  id: string;
  title: string | null;
  event_type: string | null;
  event_date: string;
  event_time: string | null;
  venue: string | null;
  status: EventStatus;
}

export interface AttendanceWithMarker extends Attendance {
  profiles?: { full_name: string } | null;
}

function sortUpcomingThenRecent(events: AttendanceEventOption[]): AttendanceEventOption[] {
  const today = new Date().toISOString().slice(0, 10);
  const upcoming = events
    .filter((e) => e.event_date >= today)
    .sort((a, b) => a.event_date.localeCompare(b.event_date));
  const past = events
    .filter((e) => e.event_date < today)
    .sort((a, b) => b.event_date.localeCompare(a.event_date));
  return [...upcoming, ...past];
}

export function useAttendanceEvents(isSupervisor: boolean) {
  return useQuery({
    queryKey: [...attendanceKeys.events, isSupervisor ? 'sup' : 'office'],
    queryFn: async (): Promise<AttendanceEventOption[]> => {
      if (isSupervisor) {
        const { data, error } = await supabase
          .from('supervisor_events')
          .select('id, title, event_type, event_date, event_time, venue, status')
          .neq('status', 'cancelled');
        if (error) throw error;
        return sortUpcomingThenRecent((data ?? []) as AttendanceEventOption[]);
      }

      const { data, error } = await supabase
        .from('events')
        .select('id, title, event_type, event_date, event_time, venue, status')
        .is('deleted_at', null)
        .neq('status', 'cancelled');
      if (error) throw error;
      return sortUpcomingThenRecent((data ?? []) as AttendanceEventOption[]);
    },
  });
}

export function useEventAttendance(eventId: string | undefined) {
  return useQuery({
    queryKey: attendanceKeys.byEvent(eventId ?? ''),
    enabled: Boolean(eventId),
    queryFn: async (): Promise<AttendanceWithMarker[]> => {
      if (!eventId) return [];
      const { data, error } = await supabase
        .from('attendance')
        .select('id, event_id, staff_id, units, marked_by, created_at, profiles:marked_by(full_name)')
        .eq('event_id', eventId);
      if (error) throw error;
      return (data ?? []) as unknown as AttendanceWithMarker[];
    },
  });
}

export function useSaveAttendance(eventId: string) {
  return useCrudMutation({
    mutationFn: async (input: {
      present: { staff_id: string; units: number }[];
      removeStaffIds: string[];
      markedBy: string | null;
    }) => {
      if (input.present.length > 0) {
        const rows = input.present.map((p) => ({
          event_id: eventId,
          staff_id: p.staff_id,
          units: p.units,
          marked_by: input.markedBy,
        }));
        const { error } = await supabase
          .from('attendance')
          .upsert(rows, { onConflict: 'event_id,staff_id' });
        if (error) throw error;
      }

      if (input.removeStaffIds.length > 0) {
        const { error } = await supabase
          .from('attendance')
          .delete()
          .eq('event_id', eventId)
          .in('staff_id', input.removeStaffIds);
        if (error) throw error;
      }
    },
    invalidateKeys: [attendanceKeys.byEvent(eventId)],
  });
}
