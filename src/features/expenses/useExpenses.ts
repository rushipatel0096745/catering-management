import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useCrudMutation } from '@/hooks/useCrudMutation';
import { supabase } from '@/lib/supabase';
import type { Database, Expense } from '@/types/database';

export const expensesKeys = {
  all: ['expenses'] as const,
  byEvent: (eventId: string) => ['expenses', 'event', eventId] as const,
  byVendor: (vendorId: string) => ['expenses', 'vendor', vendorId] as const,
  detail: (id: string) => ['expenses', 'detail', id] as const,
  eventsPicker: (isSupervisor: boolean) =>
    ['expenses', 'events-picker', isSupervisor] as const,
};

export interface ExpenseEventOption {
  id: string;
  title: string | null;
  bill_no: number | null;
  event_date: string;
}

export interface ExpenseWithRelations extends Expense {
  category_name: string | null;
  vendor_name: string | null;
  event_title: string | null;
  event_bill_no: number | null;
  added_by_name: string | null;
}

function todayIso(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function sortEventsUpcomingFirst(
  events: ExpenseEventOption[],
): ExpenseEventOption[] {
  const today = todayIso();
  const upcoming = events
    .filter((e) => e.event_date >= today)
    .sort((a, b) => a.event_date.localeCompare(b.event_date));
  const past = events
    .filter((e) => e.event_date < today)
    .sort((a, b) => b.event_date.localeCompare(a.event_date));
  return [...upcoming, ...past];
}

export function useExpenseEventsPicker(isSupervisor: boolean) {
  return useQuery({
    queryKey: expensesKeys.eventsPicker(isSupervisor),
    queryFn: async (): Promise<ExpenseEventOption[]> => {
      if (isSupervisor) {
        const { data, error } = await supabase
          .from('supervisor_events')
          .select('id, title, event_date');
        if (error) throw error;
        return sortEventsUpcomingFirst(
          (data ?? []).map((e) => ({
            id: e.id,
            title: e.title,
            bill_no: null,
            event_date: e.event_date,
          })),
        );
      }

      const { data, error } = await supabase
        .from('events')
        .select('id, title, bill_no, event_date')
        .is('deleted_at', null);
      if (error) throw error;
      return sortEventsUpcomingFirst(
        (data ?? []).map((e) => ({
          id: e.id,
          title: e.title,
          bill_no: e.bill_no,
          event_date: e.event_date,
        })),
      );
    },
  });
}

async function enrichExpenses(
  rows: Expense[],
  isSupervisor: boolean,
): Promise<ExpenseWithRelations[]> {
  if (rows.length === 0) return [];

  const [catRes, vendorRes, eventRes, profileRes] = await Promise.all([
    supabase
      .from('expense_categories')
      .select('id, name'),
    supabase
      .from('vendors')
      .select('id, name')
      .is('deleted_at', null),
    isSupervisor
      ? supabase.from('supervisor_events').select('id, title')
      : supabase.from('events').select('id, title, bill_no').is('deleted_at', null),
    supabase.from('profiles').select('id, full_name'),
  ]);

  const catMap = new Map((catRes.data ?? []).map((c) => [c.id, c.name]));
  const vendorMap = new Map((vendorRes.data ?? []).map((v) => [v.id, v.name]));
  const eventMap = new Map<string, { title: string | null; bill_no: number | null }>();
  for (const ev of eventRes.data ?? []) {
    eventMap.set(ev.id, {
      title: ev.title,
      bill_no: 'bill_no' in ev ? (ev.bill_no as number) : null,
    });
  }
  const profileMap = new Map(
    (profileRes.data ?? []).map((p) => [p.id, p.full_name]),
  );

  return rows.map((row) => {
    const ev = row.event_id ? eventMap.get(row.event_id) : undefined;
    return {
      ...row,
      category_name: row.category_id ? (catMap.get(row.category_id) ?? null) : null,
      vendor_name: row.vendor_id ? (vendorMap.get(row.vendor_id) ?? null) : null,
      event_title: ev?.title ?? null,
      event_bill_no: ev?.bill_no ?? null,
      added_by_name: row.created_by ? (profileMap.get(row.created_by) ?? null) : null,
    };
  });
}

export function useExpensesList(isSupervisor: boolean) {
  return useQuery({
    queryKey: [...expensesKeys.all, isSupervisor],
    queryFn: async (): Promise<ExpenseWithRelations[]> => {
      const { data, error } = await supabase
        .from('expenses')
        .select('*')
        .is('deleted_at', null)
        .order('paid_on', { ascending: false })
        .order('created_at', { ascending: false });

      if (error) throw error;
      return enrichExpenses(data ?? [], isSupervisor);
    },
  });
}

export function useEventExpenses(eventId: string, isSupervisor = false) {
  return useQuery({
    queryKey: expensesKeys.byEvent(eventId),
    enabled: Boolean(eventId),
    queryFn: async (): Promise<ExpenseWithRelations[]> => {
      const { data, error } = await supabase
        .from('expenses')
        .select('*')
        .eq('event_id', eventId)
        .is('deleted_at', null)
        .order('paid_on', { ascending: false })
        .order('created_at', { ascending: false });

      if (error) throw error;
      return enrichExpenses(data ?? [], isSupervisor);
    },
  });
}

export function useExpenseById(id: string | undefined) {
  return useQuery({
    queryKey: expensesKeys.detail(id ?? ''),
    enabled: Boolean(id),
    queryFn: async (): Promise<Expense> => {
      const { data, error } = await supabase
        .from('expenses')
        .select('*')
        .eq('id', id!)
        .is('deleted_at', null)
        .single();
      if (error) throw error;
      return data;
    },
  });
}

type ExpenseInsert = Database['public']['Tables']['expenses']['Insert'];
type ExpenseUpdate = Database['public']['Tables']['expenses']['Update'] & { id: string };

export function useCreateExpense() {
  return useCrudMutation({
    mutationFn: async (payload: ExpenseInsert) => {
      const { data, error } = await supabase
        .from('expenses')
        .insert(payload)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    invalidateKeys: [expensesKeys.all, ['orders'], ['vendors']],
    // Also invalidate any specific event/vendor expense queries
    successMessage: undefined,
  });
}

export function useUpdateExpense() {
  return useCrudMutation({
    mutationFn: async ({ id, ...payload }: ExpenseUpdate) => {
      const { data, error } = await supabase
        .from('expenses')
        .update({ ...payload, updated_at: new Date().toISOString() })
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    invalidateKeys: [expensesKeys.all, ['orders'], ['vendors']],
  });
}

export function useSoftDeleteExpense() {
  const { t } = useTranslation();
  return useCrudMutation({
    mutationFn: async (input: string | { id: string; isStockPurchase?: boolean }) => {
      const id = typeof input === 'string' ? input : input.id;
      const isStock = typeof input === 'string' ? false : Boolean(input.isStockPurchase);
      if (isStock) {
        const { error } = await supabase.rpc('delete_purchase', { p_expense: id });
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('expenses')
          .update({ deleted_at: new Date().toISOString() })
          .eq('id', id);
        if (error) throw error;
      }
      return id;
    },
    invalidateKeys: [expensesKeys.all, ['orders'], ['vendors'], ['inventory'], ['cashbook'], ['dashboard']],
    successMessage: t('common.deleted'),
  });
}
