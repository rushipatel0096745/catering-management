import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/features/auth/useAuth';
import { useCrudMutation } from '@/hooks/useCrudMutation';
import { supabase } from '@/lib/supabase';
import type { CalendarBlock, EventStatus } from '@/types/database';
import { findBlockForDate, getDayStatus, type CalendarEventItem } from './calendarUtils';

export const calendarKeys = {
  all: ['calendar'] as const,
  events: (from: string, to: string, isSupervisor: boolean) =>
    ['calendar', 'events', from, to, isSupervisor] as const,
  blocks: (from: string, to: string) => ['calendar', 'blocks', from, to] as const,
  limit: ['calendar', 'dailyLimit'] as const,
  dateCheck: (date: string, excludeId?: string) =>
    ['calendar', 'dateCheck', date, excludeId ?? ''] as const,
};

export function useDailyEventLimit() {
  return useQuery({
    queryKey: calendarKeys.limit,
    queryFn: async (): Promise<number> => {
      const { data, error } = await supabase
        .from('business_settings')
        .select('daily_event_limit')
        .eq('id', 1)
        .maybeSingle();
      if (error) throw error;
      return data?.daily_event_limit ?? 2;
    },
  });
}

export function useCalendarEvents(from: string, to: string) {
  const role = useAuth((s) => s.profile?.role);
  const isSupervisor = role === 'supervisor';

  return useQuery({
    queryKey: calendarKeys.events(from, to, isSupervisor),
    enabled: Boolean(role && from && to),
    queryFn: async (): Promise<CalendarEventItem[]> => {
      if (isSupervisor) {
        const { data, error } = await supabase
          .from('supervisor_events')
          .select('id, event_date, event_time, title, event_type, venue, status, est_guests, final_guests')
          .gte('event_date', from)
          .lte('event_date', to)
          .order('event_date', { ascending: true })
          .order('event_time', { ascending: true });
        if (error) throw error;
        return (data ?? []).map((r) => ({
          id: r.id,
          bill_no: null,
          event_date: r.event_date,
          event_time: r.event_time,
          title: r.title,
          event_type: r.event_type,
          venue: r.venue,
          status: r.status,
          est_guests: r.est_guests,
          final_guests: r.final_guests,
          client_name: null,
        }));
      }

      const { data, error } = await supabase
        .from('events')
        .select('id, bill_no, event_date, event_time, title, event_type, venue, status, est_guests, final_guests, clients(name)')
        .is('deleted_at', null)
        .gte('event_date', from)
        .lte('event_date', to)
        .order('event_date', { ascending: true })
        .order('event_time', { ascending: true });
      if (error) throw error;

      return (data ?? []).map((r) => ({
        id: r.id,
        bill_no: r.bill_no,
        event_date: r.event_date,
        event_time: r.event_time,
        title: r.title,
        event_type: r.event_type,
        venue: r.venue,
        status: r.status,
        est_guests: r.est_guests,
        final_guests: r.final_guests,
        client_name: ((r as unknown as { clients: { name: string } | null }).clients)?.name ?? null,
      }));
    },
  });
}

export function useCalendarBlocks(from: string, to: string) {
  return useQuery({
    queryKey: calendarKeys.blocks(from, to),
    enabled: Boolean(from && to),
    queryFn: async (): Promise<CalendarBlock[]> => {
      const { data, error } = await supabase
        .from('calendar_blocks')
        .select('*')
        .lte('start_date', to)
        .gte('end_date', from)
        .order('start_date', { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
  });
}

export interface DateOtherOrder {
  id: string;
  bill_no: number;
  title: string | null;
  status: EventStatus;
  event_time: string | null;
}

export function useDateAvailability(date: string | undefined, excludeEventId?: string) {
  const { data: limit = 2 } = useDailyEventLimit();

  return useQuery({
    queryKey: calendarKeys.dateCheck(date ?? '', excludeEventId),
    enabled: Boolean(date),
    queryFn: async () => {
      const target = date!;
      const [evRes, blkRes] = await Promise.all([
        supabase
          .from('events')
          .select('id, bill_no, title, status, event_time')
          .eq('event_date', target)
          .is('deleted_at', null)
          .neq('status', 'cancelled')
          .order('event_time', { ascending: true }),
        supabase
          .from('calendar_blocks')
          .select('*')
          .lte('start_date', target)
          .gte('end_date', target)
          .order('start_date', { ascending: true }),
      ]);
      if (evRes.error) throw evRes.error;
      if (blkRes.error) throw blkRes.error;

      const otherOrders = (evRes.data ?? []).filter((o) => o.id !== excludeEventId);
      const block = findBlockForDate(target, blkRes.data ?? []);
      const currentStatus = getDayStatus(otherOrders.length, limit, block);
      const projectedStatus = getDayStatus(otherOrders.length + 1, limit, block);

      return {
        otherOrders: otherOrders as DateOtherOrder[],
        block,
        limit,
        currentStatus,
        projectedStatus,
      };
    },
  });
}

export function useRescheduleEvent() {
  return useCrudMutation({
    mutationFn: async ({ id, event_date }: { id: string; event_date: string }) => {
      const { error } = await supabase.from('events').update({ event_date }).eq('id', id);
      if (error) throw error;
    },
    invalidateKeys: [calendarKeys.all, ['orders'], ['dashboard']],
  });
}

export function useSaveCalendarBlock() {
  return useCrudMutation({
    mutationFn: async ({
      id,
      ...fields
    }: {
      id?: string;
      start_date: string;
      end_date: string;
      title: string;
      notes: string | null;
    }) => {
      if (id) {
        const { error } = await supabase.from('calendar_blocks').update(fields).eq('id', id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('calendar_blocks').insert(fields);
        if (error) throw error;
      }
    },
    invalidateKeys: [calendarKeys.all],
  });
}

export function useDeleteCalendarBlock() {
  return useCrudMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('calendar_blocks').delete().eq('id', id);
      if (error) throw error;
    },
    invalidateKeys: [calendarKeys.all],
  });
}
