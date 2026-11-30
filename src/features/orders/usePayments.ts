import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useCrudMutation } from '@/hooks/useCrudMutation';
import { supabase } from '@/lib/supabase';
import type { Database, EventPayment } from '@/types/database';
import { ordersKeys } from './useOrders';

export const paymentsKeys = {
  byEvent: (eventId: string) => ['event_payments', eventId] as const,
};

export interface PaymentWithUser extends EventPayment {
  added_by_name: string | null;
}

export function useEventPayments(eventId: string) {
  return useQuery({
    queryKey: paymentsKeys.byEvent(eventId),
    enabled: Boolean(eventId),
    queryFn: async (): Promise<PaymentWithUser[]> => {
      const { data: rows, error } = await supabase
        .from('event_payments')
        .select('*')
        .eq('event_id', eventId)
        .is('deleted_at', null)
        .order('paid_on', { ascending: false })
        .order('created_at', { ascending: false });

      if (error) throw error;

      const { data: profiles } = await supabase
        .from('profiles')
        .select('id, full_name');

      const nameMap = new Map((profiles ?? []).map((p) => [p.id, p.full_name]));

      return (rows ?? []).map((row) => ({
        ...row,
        added_by_name: row.created_by ? (nameMap.get(row.created_by) ?? null) : null,
      }));
    },
  });
}

type PaymentInsert = Database['public']['Tables']['event_payments']['Insert'];
type PaymentUpdate = Database['public']['Tables']['event_payments']['Update'] & {
  id: string;
};

export function useCreatePayment(eventId: string) {
  return useCrudMutation({
    mutationFn: async (payload: Omit<PaymentInsert, 'event_id'>) => {
      const { data, error } = await supabase
        .from('event_payments')
        .insert({ ...payload, event_id: eventId })
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    invalidateKeys: [
      paymentsKeys.byEvent(eventId),
      ordersKeys.detail(eventId),
      ordersKeys.all,
    ],
  });
}

export function useUpdatePayment(eventId: string) {
  return useCrudMutation({
    mutationFn: async ({ id, ...payload }: PaymentUpdate) => {
      const { data, error } = await supabase
        .from('event_payments')
        .update(payload)
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    invalidateKeys: [
      paymentsKeys.byEvent(eventId),
      ordersKeys.detail(eventId),
      ordersKeys.all,
    ],
  });
}

export function useSoftDeletePayment(eventId: string) {
  const { t } = useTranslation();
  return useCrudMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('event_payments')
        .update({ deleted_at: new Date().toISOString() })
        .eq('id', id);
      if (error) throw error;
      return id;
    },
    invalidateKeys: [
      paymentsKeys.byEvent(eventId),
      ordersKeys.detail(eventId),
      ordersKeys.all,
    ],
    successMessage: t('common.deleted'),
  });
}
