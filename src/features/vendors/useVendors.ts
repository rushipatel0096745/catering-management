import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useCrudMutation } from '@/hooks/useCrudMutation';
import { supabase } from '@/lib/supabase';
import type {
  Database,
  Expense,
  Vendor,
  VendorBalance,
  VendorPayment,
} from '@/types/database';

export const vendorsKeys = {
  all: ['vendors'] as const,
  detail: (id: string) => ['vendors', id] as const,
};

export function useVendorsList() {
  return useQuery({
    queryKey: vendorsKeys.all,
    queryFn: async (): Promise<Vendor[]> => {
      const { data, error } = await supabase
        .from('vendors')
        .select('*')
        .is('deleted_at', null)
        .order('name', { ascending: true });

      if (error) throw error;
      return data ?? [];
    },
  });
}

type VendorInsert = Database['public']['Tables']['vendors']['Insert'];
type VendorUpdate = Database['public']['Tables']['vendors']['Update'] & { id: string };

export function useCreateVendor() {
  return useCrudMutation({
    mutationFn: async (payload: VendorInsert) => {
      const { data, error } = await supabase
        .from('vendors')
        .insert(payload)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    invalidateKeys: [vendorsKeys.all],
  });
}

export function useUpdateVendor() {
  return useCrudMutation({
    mutationFn: async ({ id, ...payload }: VendorUpdate) => {
      const { data, error } = await supabase
        .from('vendors')
        .update({ ...payload, updated_at: new Date().toISOString() })
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    invalidateKeys: [vendorsKeys.all],
  });
}

export function useSoftDeleteVendor() {
  const { t } = useTranslation();
  return useCrudMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('vendors')
        .update({ deleted_at: new Date().toISOString() })
        .eq('id', id);
      if (error) throw error;
      return id;
    },
    invalidateKeys: [vendorsKeys.all],
    successMessage: t('common.deleted'),
  });
}

export interface VendorCreditExpense extends Expense {
  event_title: string | null;
  event_bill_no: number | null;
  category_name: string | null;
}

export interface VendorDetailData {
  vendor: Vendor;
  balance: VendorBalance;
  creditExpenses: VendorCreditExpense[];
  payments: VendorPayment[];
}

export function useVendorDetail(vendorId: string | undefined) {
  return useQuery({
    queryKey: vendorsKeys.detail(vendorId ?? ''),
    enabled: Boolean(vendorId),
    queryFn: async (): Promise<VendorDetailData> => {
      if (!vendorId) throw new Error('Missing vendor id');

      const [vendorRes, balanceRes, expRes, payRes, catRes, eventRes] =
        await Promise.all([
          supabase
            .from('vendors')
            .select('*')
            .eq('id', vendorId)
            .is('deleted_at', null)
            .single(),
          supabase
            .from('vendor_balances')
            .select('*')
            .eq('vendor_id', vendorId)
            .single(),
          supabase
            .from('expenses')
            .select('*')
            .eq('vendor_id', vendorId)
            .eq('mode', 'credit')
            .is('deleted_at', null)
            .order('paid_on', { ascending: false })
            .order('created_at', { ascending: false }),
          supabase
            .from('vendor_payments')
            .select('*')
            .eq('vendor_id', vendorId)
            .is('deleted_at', null)
            .order('paid_on', { ascending: false })
            .order('created_at', { ascending: false }),
          supabase
            .from('expense_categories')
            .select('id, name'),
          supabase
            .from('events')
            .select('id, title, bill_no')
            .is('deleted_at', null),
        ]);

      if (vendorRes.error) throw vendorRes.error;
      if (balanceRes.error) throw balanceRes.error;
      if (expRes.error) throw expRes.error;
      if (payRes.error) throw payRes.error;

      const catMap = new Map((catRes.data ?? []).map((c) => [c.id, c.name]));
      const eventMap = new Map((eventRes.data ?? []).map((e) => [e.id, e]));

      const creditExpenses: VendorCreditExpense[] = (expRes.data ?? []).map((row) => {
        const ev = row.event_id ? eventMap.get(row.event_id) : undefined;
        return {
          ...row,
          event_title: ev?.title ?? null,
          event_bill_no: ev?.bill_no ?? null,
          category_name: row.category_id ? (catMap.get(row.category_id) ?? null) : null,
        };
      });

      return {
        vendor: vendorRes.data,
        balance: balanceRes.data,
        creditExpenses,
        payments: payRes.data ?? [],
      };
    },
  });
}

type VendorPaymentInsert = Database['public']['Tables']['vendor_payments']['Insert'];

export function useCreateVendorPayment(vendorId: string) {
  return useCrudMutation({
    mutationFn: async (payload: Omit<VendorPaymentInsert, 'vendor_id'>) => {
      const { data, error } = await supabase
        .from('vendor_payments')
        .insert({ ...payload, vendor_id: vendorId })
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    invalidateKeys: [vendorsKeys.detail(vendorId), vendorsKeys.all],
  });
}

export function useSoftDeleteVendorPayment(vendorId: string) {
  const { t } = useTranslation();
  return useCrudMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('vendor_payments')
        .update({ deleted_at: new Date().toISOString() })
        .eq('id', id);
      if (error) throw error;
      return id;
    },
    invalidateKeys: [vendorsKeys.detail(vendorId), vendorsKeys.all],
    successMessage: t('common.deleted'),
  });
}
