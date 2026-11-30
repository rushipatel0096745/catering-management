import { useQuery } from '@tanstack/react-query';
import { useCrudMutation } from '@/hooks/useCrudMutation';
import { supabase } from '@/lib/supabase';
import type { Database, Staff, StaffPublic } from '@/types/database';

export const staffKeys = {
  all: ['staff'] as const,
  public: ['staff', 'public'] as const,
};

export function useStaffList(isSupervisor: boolean) {
  return useQuery({
    queryKey: isSupervisor ? staffKeys.public : staffKeys.all,
    queryFn: async (): Promise<(Staff | StaffPublic)[]> => {
      if (isSupervisor) {
        const { data, error } = await supabase
          .from('staff_public')
          .select('id, name, staff_type, active')
          .order('name', { ascending: true });
        if (error) throw error;
        return data ?? [];
      }

      const { data, error } = await supabase
        .from('staff')
        .select('*')
        .order('name', { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
  });
}

type StaffInsert = Database['public']['Tables']['staff']['Insert'];
type StaffUpdate = Database['public']['Tables']['staff']['Update'] & { id: string };

export function useCreateStaff() {
  return useCrudMutation({
    mutationFn: async (payload: StaffInsert) => {
      const { data, error } = await supabase
        .from('staff')
        .insert(payload)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    invalidateKeys: [staffKeys.all, staffKeys.public],
  });
}

export function useUpdateStaff() {
  return useCrudMutation({
    mutationFn: async ({ id, ...payload }: StaffUpdate) => {
      const { data, error } = await supabase
        .from('staff')
        .update({ ...payload, updated_at: new Date().toISOString() })
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    invalidateKeys: [staffKeys.all, staffKeys.public],
  });
}
