import { useQuery } from '@tanstack/react-query';
import { useCrudMutation } from '@/hooks/useCrudMutation';
import { supabase } from '@/lib/supabase';
import type {
  AppRole,
  BusinessSettings,
  Database,
  ExpenseCategory,
  PricingRule,
  Profile,
  Unit,
} from '@/types/database';

export const settingsKeys = {
  business: ['settings', 'business'] as const,
  categories: ['settings', 'categories'] as const,
  units: ['settings', 'units'] as const,
  pricingRules: ['settings', 'pricingRules'] as const,
  users: ['settings', 'users'] as const,
};

// Business settings (id = 1)
export function useBusinessSettings() {
  return useQuery({
    queryKey: settingsKeys.business,
    queryFn: async (): Promise<BusinessSettings> => {
      const { data, error } = await supabase
        .from('business_settings')
        .select('*')
        .eq('id', 1)
        .single();
      if (error) throw error;
      return data;
    },
  });
}

export function useUpdateBusinessSettings() {
  return useCrudMutation({
    mutationFn: async (
      payload: Database['public']['Tables']['business_settings']['Update'],
    ) => {
      const { data, error } = await supabase
        .from('business_settings')
        .update(payload)
        .eq('id', 1)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    invalidateKeys: [settingsKeys.business, ['cashbook'], ['dashboard']],
  });
}

// Expense categories
export function useCategoriesList() {
  return useQuery({
    queryKey: settingsKeys.categories,
    queryFn: async (): Promise<ExpenseCategory[]> => {
      const { data, error } = await supabase
        .from('expense_categories')
        .select('*')
        .order('name', { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useCreateCategory() {
  return useCrudMutation({
    mutationFn: async (payload: { name: string; active: boolean }) => {
      const { data, error } = await supabase
        .from('expense_categories')
        .insert(payload)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    invalidateKeys: [settingsKeys.categories],
  });
}

export function useUpdateCategory() {
  return useCrudMutation({
    mutationFn: async ({
      id,
      ...payload
    }: {
      id: string;
      name?: string;
      active?: boolean;
    }) => {
      const { data, error } = await supabase
        .from('expense_categories')
        .update(payload)
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    invalidateKeys: [settingsKeys.categories],
  });
}

// Units
export function useUnitsList() {
  return useQuery({
    queryKey: settingsKeys.units,
    queryFn: async (): Promise<Unit[]> => {
      const { data, error } = await supabase
        .from('units')
        .select('*')
        .order('code', { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useCreateUnit() {
  return useCrudMutation({
    mutationFn: async (payload: Unit) => {
      const { data, error } = await supabase
        .from('units')
        .insert(payload)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    invalidateKeys: [settingsKeys.units],
  });
}

// Pricing rules
export function usePricingRulesList() {
  return useQuery({
    queryKey: settingsKeys.pricingRules,
    queryFn: async (): Promise<PricingRule[]> => {
      const { data, error } = await supabase
        .from('pricing_rules')
        .select('*')
        .order('name', { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
  });
}

type PricingRuleInsert = Database['public']['Tables']['pricing_rules']['Insert'];
type PricingRuleUpdate = Database['public']['Tables']['pricing_rules']['Update'] & {
  id: string;
};

export function useCreatePricingRule() {
  return useCrudMutation({
    mutationFn: async (payload: PricingRuleInsert) => {
      const { data, error } = await supabase
        .from('pricing_rules')
        .insert(payload)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    invalidateKeys: [settingsKeys.pricingRules],
  });
}

export function useUpdatePricingRule() {
  return useCrudMutation({
    mutationFn: async ({ id, ...payload }: PricingRuleUpdate) => {
      const { data, error } = await supabase
        .from('pricing_rules')
        .update(payload)
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    invalidateKeys: [settingsKeys.pricingRules],
  });
}

// Users (profiles)
export function useUsersList() {
  return useQuery({
    queryKey: settingsKeys.users,
    queryFn: async (): Promise<Profile[]> => {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .order('created_at', { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useUpdateUserProfile() {
  return useCrudMutation({
    mutationFn: async ({
      id,
      role,
      active,
    }: {
      id: string;
      role?: AppRole;
      active?: boolean;
    }) => {
      const { data, error } = await supabase
        .from('profiles')
        .update({ role, active })
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    invalidateKeys: [settingsKeys.users],
  });
}
