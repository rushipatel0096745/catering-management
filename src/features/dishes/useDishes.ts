import { useQuery } from '@tanstack/react-query';
import { useCrudMutation } from '@/hooks/useCrudMutation';
import { supabase } from '@/lib/supabase';
import type { Database, Dish } from '@/types/database';

export const dishesKeys = {
  all: ['dishes'] as const,
};

export function useDishesList() {
  return useQuery({
    queryKey: dishesKeys.all,
    queryFn: async (): Promise<Dish[]> => {
      const { data, error } = await supabase
        .from('dishes')
        .select('*')
        .order('name_en', { ascending: true });

      if (error) throw error;
      return data ?? [];
    },
  });
}

type DishInsert = Database['public']['Tables']['dishes']['Insert'];
type DishUpdate = Database['public']['Tables']['dishes']['Update'] & { id: string };

export function useCreateDish() {
  return useCrudMutation({
    mutationFn: async (payload: DishInsert) => {
      const { data, error } = await supabase
        .from('dishes')
        .insert(payload)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    invalidateKeys: [dishesKeys.all],
  });
}

export function useUpdateDish() {
  return useCrudMutation({
    mutationFn: async ({ id, ...payload }: DishUpdate) => {
      const { data, error } = await supabase
        .from('dishes')
        .update({ ...payload, updated_at: new Date().toISOString() })
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    invalidateKeys: [dishesKeys.all],
  });
}
