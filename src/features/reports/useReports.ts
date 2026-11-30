import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import type {
  EventFinancials,
  EventIngredientCompare,
  ExpenseTotalRow,
  MonthlyPnl,
  StaffPayoutRow,
  VendorBalance,
} from '@/types/database';
import type { DateRange } from './reportUtils';

export type ExpenseGroupBy = 'category' | 'vendor' | 'event' | 'mode' | 'month';

export function useEventFinancialsReport(range: DateRange) {
  return useQuery({
    queryKey: ['reports', 'event_financials', range.from, range.to],
    queryFn: async (): Promise<EventFinancials[]> => {
      const { data, error } = await supabase
        .from('event_financials')
        .select('*')
        .gte('event_date', range.from)
        .lte('event_date', range.to)
        .order('event_date', { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useMonthlyPnlReport(range: DateRange) {
  const fromMonth = `${range.from.slice(0, 7)}-01`;
  const toMonth = `${range.to.slice(0, 7)}-01`;
  return useQuery({
    queryKey: ['reports', 'monthly_pnl', fromMonth, toMonth],
    queryFn: async (): Promise<MonthlyPnl[]> => {
      const { data, error } = await supabase
        .from('monthly_pnl')
        .select('*')
        .gte('month', fromMonth)
        .lte('month', toMonth)
        .order('month', { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useExpenseTotalsReport(range: DateRange, groupBy: ExpenseGroupBy) {
  return useQuery({
    queryKey: ['reports', 'expense_totals', range.from, range.to, groupBy],
    queryFn: async (): Promise<ExpenseTotalRow[]> => {
      const { data, error } = await supabase.rpc('report_expense_totals', {
        p_from: range.from,
        p_to: range.to,
        p_group: groupBy,
      });
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useStaffPayoutsReport(range: DateRange) {
  return useQuery({
    queryKey: ['reports', 'staff_payouts', range.from, range.to],
    queryFn: async (): Promise<StaffPayoutRow[]> => {
      const { data, error } = await supabase.rpc('report_staff_payouts', {
        p_from: range.from,
        p_to: range.to,
      });
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useDuesReport() {
  return useQuery({
    queryKey: ['reports', 'dues'],
    queryFn: async (): Promise<{
      receivables: EventFinancials[];
      payables: VendorBalance[];
    }> => {
      const [recRes, payRes] = await Promise.all([
        supabase
          .from('event_financials')
          .select('*')
          .gt('due_paise', 0)
          .neq('status', 'cancelled')
          .order('event_date', { ascending: true }),
        supabase
          .from('vendor_balances')
          .select('*')
          .gt('payable_paise', 0)
          .order('payable_paise', { ascending: false }),
      ]);
      if (recRes.error) throw recRes.error;
      if (payRes.error) throw payRes.error;
      return {
        receivables: recRes.data ?? [],
        payables: payRes.data ?? [],
      };
    },
  });
}

export function useIngredientVarianceReport(eventIds: string[]) {
  return useQuery({
    queryKey: ['reports', 'ingredient_variance', eventIds],
    enabled: eventIds.length > 0,
    queryFn: async (): Promise<EventIngredientCompare[]> => {
      const { data, error } = await supabase
        .from('event_ingredient_compare')
        .select('*')
        .in('event_id', eventIds)
        .order('name_en', { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
  });
}
