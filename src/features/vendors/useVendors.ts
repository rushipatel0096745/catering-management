import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useCrudMutation } from '@/hooks/useCrudMutation';
import { supabase } from '@/lib/supabase';
import type { Database, Vendor } from '@/types/database';

export const vendorsKeys = {
  all: ['vendors'] as const,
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
