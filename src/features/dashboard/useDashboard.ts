import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import type { EventStatus, SupervisorEvent } from '@/types/database';

function monthRange(monthYm: string): { start: string; end: string } {
  const [y, m] = monthYm.split('-').map(Number);
  const lastDay = new Date(y, m, 0).getDate();
  return {
    start: `${monthYm}-01`,
    end: `${monthYm}-${String(lastDay).padStart(2, '0')}`,
  };
}

function addDaysIso(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d + days);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

export interface DashboardEventRow {
  event_id: string;
  bill_no: number;
  title: string | null;
  event_date: string;
  status: EventStatus;
  client_id: string | null;
  client_name: string | null;
  due_paise: number;
}

export interface OfficeDashboardData {
  billedPaise: number;
  receivedPaise: number;
  expensesPaise: number;
  profitPaise: number;
  clientDuesPaise: number;
  vendorPayablePaise: number;
  staffDuesPaise: number;
  upcomingEvents: DashboardEventRow[];
  needsAttention: DashboardEventRow[];
}

export function useOfficeDashboard(monthYm: string, enabled: boolean) {
  return useQuery({
    queryKey: ['dashboard', 'office', monthYm],
    enabled,
    queryFn: async (): Promise<OfficeDashboardData> => {
      const { start, end } = monthRange(monthYm);
      const today = new Date().toISOString().slice(0, 10);
      const in14Days = addDaysIso(today, 14);

      const [
        finRes,
        payRes,
        expRes,
        pnlRes,
        venRes,
        staffRes,
        clientsRes,
      ] = await Promise.all([
        supabase
          .from('event_financials')
          .select('event_id, bill_no, title, event_date, status, client_id, bill_total_paise, due_paise'),
        supabase
          .from('event_payments')
          .select('amount_paise')
          .is('deleted_at', null)
          .gte('paid_on', start)
          .lte('paid_on', end),
        supabase
          .from('expenses')
          .select('amount_paise')
          .is('deleted_at', null)
          .gte('paid_on', start)
          .lte('paid_on', end),
        supabase
          .from('monthly_pnl')
          .select('profit_paise')
          .eq('month', start)
          .maybeSingle(),
        supabase.from('vendor_balances').select('payable_paise'),
        supabase.from('staff_balances').select('net_due_paise'),
        supabase.from('clients').select('id, name').is('deleted_at', null),
      ]);

      for (const res of [finRes, payRes, expRes, pnlRes, venRes, staffRes, clientsRes]) {
        if (res.error) throw res.error;
      }

      const clientMap = new Map<string, string>();
      for (const c of clientsRes.data ?? []) {
        clientMap.set(c.id, c.name);
      }

      const financials = finRes.data ?? [];
      let billedPaise = 0;
      let clientDuesPaise = 0;
      const upcomingEvents: DashboardEventRow[] = [];
      const needsAttention: DashboardEventRow[] = [];

      for (const row of financials) {
        if (row.status !== 'cancelled') {
          if (row.event_date >= start && row.event_date <= end) {
            billedPaise += row.bill_total_paise;
          }
          if (row.due_paise > 0) {
            clientDuesPaise += row.due_paise;
          }
          if (row.event_date >= today && row.event_date <= in14Days) {
            upcomingEvents.push({
              event_id: row.event_id,
              bill_no: row.bill_no,
              title: row.title,
              event_date: row.event_date,
              status: row.status,
              client_id: row.client_id,
              client_name: row.client_id ? clientMap.get(row.client_id) ?? null : null,
              due_paise: row.due_paise,
            });
          }
        }
        if (row.status === 'completed' && row.due_paise > 0) {
          needsAttention.push({
            event_id: row.event_id,
            bill_no: row.bill_no,
            title: row.title,
            event_date: row.event_date,
            status: row.status,
            client_id: row.client_id,
            client_name: row.client_id ? clientMap.get(row.client_id) ?? null : null,
            due_paise: row.due_paise,
          });
        }
      }

      upcomingEvents.sort((a, b) => a.event_date.localeCompare(b.event_date));
      needsAttention.sort((a, b) => b.event_date.localeCompare(a.event_date));

      const receivedPaise = (payRes.data ?? []).reduce((s, r) => s + r.amount_paise, 0);
      const expensesPaise = (expRes.data ?? []).reduce((s, r) => s + r.amount_paise, 0);
      const profitPaise = pnlRes.data?.profit_paise ?? 0;
      const vendorPayablePaise = (venRes.data ?? []).reduce(
        (s, r) => s + (r.payable_paise > 0 ? r.payable_paise : 0),
        0,
      );
      const staffDuesPaise = (staffRes.data ?? []).reduce(
        (s, r) => s + (r.net_due_paise > 0 ? r.net_due_paise : 0),
        0,
      );

      return {
        billedPaise,
        receivedPaise,
        expensesPaise,
        profitPaise,
        clientDuesPaise,
        vendorPayablePaise,
        staffDuesPaise,
        upcomingEvents,
        needsAttention,
      };
    },
  });
}

export function useSupervisorDashboard(enabled: boolean) {
  return useQuery({
    queryKey: ['dashboard', 'supervisor'],
    enabled,
    queryFn: async (): Promise<SupervisorEvent[]> => {
      const today = new Date().toISOString().slice(0, 10);
      const { data, error } = await supabase
        .from('supervisor_events')
        .select('*')
        .gte('event_date', today)
        .neq('status', 'cancelled')
        .order('event_date', { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
  });
}
