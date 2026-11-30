import { useQuery } from '@tanstack/react-query';
import { useCrudMutation } from '@/hooks/useCrudMutation';
import { useBusinessSettings } from '@/features/settings/useSettings';
import { supabase } from '@/lib/supabase';
import type { CashBookOpening, CashBookRow, CashEntry, Database } from '@/types/database';
import type { DateRange } from '@/features/reports/reportUtils';

export const cashbookKeys = {
  all: ['cashbook'] as const,
  range: (from: string, to: string) => ['cashbook', from, to] as const,
  today: (tomorrowIso: string) => ['cashbook', 'today', tomorrowIso] as const,
  manual: (id: string) => ['cashbook', 'manual', id] as const,
};

export function useCashbookRange(range: DateRange) {
  const { data: biz } = useBusinessSettings();
  const booksStart = biz?.books_start_date ?? null;
  const effectiveFrom = booksStart && range.from < booksStart ? booksStart : range.from;

  return useQuery({
    queryKey: [...cashbookKeys.range(range.from, range.to), booksStart],
    queryFn: async (): Promise<{
      opening: CashBookOpening;
      entries: CashBookRow[];
    }> => {
      const [openRes, rowsRes] = await Promise.all([
        supabase.rpc('cash_book_opening', { p_date: effectiveFrom }),
        supabase
          .from('cash_book')
          .select('*')
          .gte('entry_date', effectiveFrom)
          .lte('entry_date', range.to)
          .order('entry_date', { ascending: true }),
      ]);
      if (openRes.error) throw openRes.error;
      if (rowsRes.error) throw rowsRes.error;
      const opening = openRes.data?.[0] ?? { cash_paise: 0, bank_paise: 0 };
      return {
        opening,
        entries: rowsRes.data ?? [],
      };
    },
  });
}

export function useTodayCashBankBalances(enabled: boolean) {
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const tomorrowIso = tomorrow.toISOString().slice(0, 10);

  return useQuery({
    queryKey: cashbookKeys.today(tomorrowIso),
    enabled,
    queryFn: async (): Promise<CashBookOpening> => {
      const { data, error } = await supabase.rpc('cash_book_opening', {
        p_date: tomorrowIso,
      });
      if (error) throw error;
      return data?.[0] ?? { cash_paise: 0, bank_paise: 0 };
    },
  });
}

export function useManualCashEntries() {
  return useQuery({
    queryKey: ['cashbook', 'manual_list'],
    queryFn: async (): Promise<CashEntry[]> => {
      const { data, error } = await supabase
        .from('cash_entries')
        .select('*')
        .is('deleted_at', null);
      if (error) throw error;
      return data ?? [];
    },
  });
}

type CashEntryInsert = Database['public']['Tables']['cash_entries']['Insert'];
type CashEntryUpdate = Database['public']['Tables']['cash_entries']['Update'] & { id: string };

export function useCreateCashEntries() {
  return useCrudMutation({
    mutationFn: async (rows: CashEntryInsert | CashEntryInsert[]) => {
      const list = Array.isArray(rows) ? rows : [rows];
      const { data, error } = await supabase.from('cash_entries').insert(list).select();
      if (error) throw error;
      return data ?? [];
    },
    invalidateKeys: [cashbookKeys.all, ['dashboard']],
  });
}

export function useUpdateCashEntry() {
  return useCrudMutation({
    mutationFn: async ({ id, ...patch }: CashEntryUpdate) => {
      const { data, error } = await supabase
        .from('cash_entries')
        .update(patch)
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    invalidateKeys: [cashbookKeys.all, ['dashboard']],
  });
}

export function useSoftDeleteCashEntry() {
  return useCrudMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('cash_entries')
        .update({ deleted_at: new Date().toISOString() })
        .eq('id', id);
      if (error) throw error;
    },
    invalidateKeys: [cashbookKeys.all, ['dashboard']],
  });
}
