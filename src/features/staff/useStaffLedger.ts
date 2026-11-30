import { useQuery } from '@tanstack/react-query';
import { useCrudMutation } from '@/hooks/useCrudMutation';
import { ordersKeys } from '@/features/orders/useOrders';
import { supabase } from '@/lib/supabase';
import type { Database, PayMode, StaffBalance, StaffLedger } from '@/types/database';
import { computePartialAdvanceRecovery } from './settlement';

export const staffLedgerKeys = {
  all: ['staff_ledger'] as const,
  balances: ['staff_balances'] as const,
  byStaff: (staffId: string) => ['staff_ledger', 'staff', staffId] as const,
  byEvent: (eventId: string) => ['staff_ledger', 'event', eventId] as const,
};

export interface StaffLedgerWithEvent extends StaffLedger {
  events?: {
    id: string;
    title: string | null;
    bill_no: number;
    event_date: string;
  } | null;
}

export interface EventEarningWithStaff extends StaffLedger {
  staff?: {
    id: string;
    name: string;
    staff_type: string | null;
    default_rate_paise: number | null;
  } | null;
}

export function useStaffBalances(enabled = true) {
  return useQuery({
    queryKey: staffLedgerKeys.balances,
    enabled,
    queryFn: async (): Promise<StaffBalance[]> => {
      const { data, error } = await supabase
        .from('staff_balances')
        .select('*')
        .order('name', { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useStaffLedgerByStaff(staffId: string | undefined) {
  return useQuery({
    queryKey: staffLedgerKeys.byStaff(staffId ?? ''),
    enabled: Boolean(staffId),
    queryFn: async (): Promise<StaffLedgerWithEvent[]> => {
      if (!staffId) return [];
      const { data, error } = await supabase
        .from('staff_ledger')
        .select('*, events:event_id(id, title, bill_no, event_date)')
        .eq('staff_id', staffId)
        .is('deleted_at', null)
        .order('entry_date', { ascending: false })
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data ?? []) as unknown as StaffLedgerWithEvent[];
    },
  });
}

export function useEventEarnings(eventId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: staffLedgerKeys.byEvent(eventId ?? ''),
    enabled: Boolean(eventId) && enabled,
    queryFn: async (): Promise<EventEarningWithStaff[]> => {
      if (!eventId) return [];
      const { data, error } = await supabase
        .from('staff_ledger')
        .select('*, staff:staff_id(id, name, staff_type, default_rate_paise)')
        .eq('event_id', eventId)
        .eq('entry_type', 'earning')
        .is('deleted_at', null)
        .order('created_at', { ascending: true });
      if (error) throw error;
      return (data ?? []) as unknown as EventEarningWithStaff[];
    },
  });
}

type StaffLedgerInsert = Database['public']['Tables']['staff_ledger']['Insert'];

export function useCreateLedgerEntries() {
  return useCrudMutation({
    mutationFn: async (rows: StaffLedgerInsert | StaffLedgerInsert[]) => {
      const list = Array.isArray(rows) ? rows : [rows];
      if (list.length === 0) return [];
      const { data, error } = await supabase
        .from('staff_ledger')
        .insert(list)
        .select();
      if (error) throw error;
      return data ?? [];
    },
    invalidateKeys: [staffLedgerKeys.all, staffLedgerKeys.balances, ordersKeys.all],
  });
}

export function useUpdateLedgerEntry() {
  return useCrudMutation({
    mutationFn: async ({
      id,
      ...patch
    }: {
      id: string;
      units?: number | null;
      rate_paise?: number | null;
      amount_paise?: number;
      entry_date?: string;
      note?: string | null;
    }) => {
      const { data, error } = await supabase
        .from('staff_ledger')
        .update(patch)
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    invalidateKeys: [staffLedgerKeys.all, staffLedgerKeys.balances, ordersKeys.all],
  });
}

export function useSoftDeleteLedgerEntry() {
  return useCrudMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('staff_ledger')
        .update({ deleted_at: new Date().toISOString() })
        .eq('id', id);
      if (error) throw error;
    },
    invalidateKeys: [staffLedgerKeys.all, staffLedgerKeys.balances, ordersKeys.all],
  });
}

export function useSettleLedgerRows() {
  return useCrudMutation({
    mutationFn: async ({
      ids,
      paidOn,
      settledMode,
    }: {
      ids: string[];
      paidOn: string;
      settledMode: PayMode;
    }) => {
      const settlementId = crypto.randomUUID();
      const { error } = await supabase
        .from('staff_ledger')
        .update({
          is_paid: true,
          paid_on: paidOn,
          settlement_id: settlementId,
          settled_mode: settledMode,
        })
        .in('id', ids);
      if (error) throw error;
      return settlementId;
    },
    invalidateKeys: [staffLedgerKeys.all, staffLedgerKeys.balances, ['cashbook'], ['dashboard']],
  });
}

export function useRecoverPartialAdvance() {
  return useCrudMutation({
    mutationFn: async ({
      row,
      recoverAmountPaise,
      paidOn,
      remainderNote,
      settledMode = 'cash',
    }: {
      row: StaffLedger;
      recoverAmountPaise: number;
      paidOn: string;
      remainderNote: string;
      settledMode?: PayMode;
    }) => {
      const { settledPaise, remainderPaise } = computePartialAdvanceRecovery(
        row.amount_paise,
        recoverAmountPaise,
      );
      const settlementId = crypto.randomUUID();

      const { error: updateError } = await supabase
        .from('staff_ledger')
        .update({
          amount_paise: settledPaise,
          is_paid: true,
          paid_on: paidOn,
          settlement_id: settlementId,
          settled_mode: settledMode,
        })
        .eq('id', row.id);
      if (updateError) throw updateError;

      const { error: insertError } = await supabase.from('staff_ledger').insert({
        staff_id: row.staff_id,
        event_id: row.event_id,
        entry_type: 'advance',
        amount_paise: remainderPaise,
        entry_date: row.entry_date,
        is_paid: false,
        paid_on: null,
        settlement_id: null,
        cash_mode: row.cash_mode,
        note: remainderNote,
      });

      if (insertError) {
        await supabase
          .from('staff_ledger')
          .update({
            amount_paise: row.amount_paise,
            is_paid: false,
            paid_on: null,
            settlement_id: null,
            settled_mode: null,
          })
          .eq('id', row.id);
        throw insertError;
      }
    },
    invalidateKeys: [staffLedgerKeys.all, staffLedgerKeys.balances, ['cashbook'], ['dashboard']],
  });
}

export function useUndoSettlement() {
  return useCrudMutation({
    mutationFn: async (settlementId: string) => {
      const { error } = await supabase
        .from('staff_ledger')
        .update({
          is_paid: false,
          paid_on: null,
          settlement_id: null,
          settled_mode: null,
        })
        .eq('settlement_id', settlementId);
      if (error) throw error;
    },
    invalidateKeys: [staffLedgerKeys.all, staffLedgerKeys.balances, ['cashbook'], ['dashboard']],
  });
}
