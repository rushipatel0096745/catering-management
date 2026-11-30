import { useQuery } from '@tanstack/react-query';
import { useCrudMutation } from '@/hooks/useCrudMutation';
import { supabase } from '@/lib/supabase';
import type {
  Database,
  Item,
  ItemPriceHistory,
  ItemUnitConversion,
  Json,
  StockBalance,
  StockMovement,
  StockValue,
  SupervisorStockMovement,
} from '@/types/database';

export const inventoryKeys = {
  all: ['inventory'] as const,
  items: ['inventory', 'items'] as const,
  conversions: ['inventory', 'conversions'] as const,
  balance: ['inventory', 'balance'] as const,
  value: ['inventory', 'value'] as const,
  priceHistory: (itemId?: string) => ['inventory', 'priceHistory', itemId ?? 'all'] as const,
  movements: (isSup: boolean) => ['inventory', 'movements', isSup ? 'sup' : 'office'] as const,
  recipes: (dishId: string) => ['inventory', 'recipes', dishId] as const,
};

export interface OfficeMovementRow extends StockMovement {
  items?: { name_en: string; unit: string } | null;
  events?: { id: string; title: string | null; bill_no: number } | null;
  vendors?: { name: string } | null;
}

export function useItemsList() {
  return useQuery({
    queryKey: inventoryKeys.items,
    queryFn: async (): Promise<Item[]> => {
      const { data, error } = await supabase
        .from('items')
        .select('*')
        .order('name_en', { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useItemConversions(itemId?: string) {
  return useQuery({
    queryKey: itemId ? [...inventoryKeys.conversions, itemId] : inventoryKeys.conversions,
    queryFn: async (): Promise<ItemUnitConversion[]> => {
      let q = supabase.from('item_unit_conversions').select('*').order('unit', { ascending: true });
      if (itemId) q = q.eq('item_id', itemId);
      const { data, error } = await q;
      if (error) throw error;
      return data ?? [];
    },
  });
}

type ItemInsert = Database['public']['Tables']['items']['Insert'];
type ItemUpdate = Database['public']['Tables']['items']['Update'] & { id: string };

export function useCreateItem() {
  return useCrudMutation({
    mutationFn: async (payload: ItemInsert) => {
      const { data, error } = await supabase.from('items').insert(payload).select().single();
      if (error) throw error;
      return data;
    },
    invalidateKeys: [inventoryKeys.all],
  });
}

export function useUpdateItem() {
  return useCrudMutation({
    mutationFn: async ({ id, ...payload }: ItemUpdate) => {
      const { data, error } = await supabase
        .from('items')
        .update({ ...payload, updated_at: new Date().toISOString() })
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    invalidateKeys: [inventoryKeys.all],
  });
}

export function useAddItemConversion() {
  return useCrudMutation({
    mutationFn: async (payload: { item_id: string; unit: string; factor: number }) => {
      const { data, error } = await supabase
        .from('item_unit_conversions')
        .insert(payload)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    invalidateKeys: [inventoryKeys.conversions],
  });
}

export function useDeleteItemConversion() {
  return useCrudMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('item_unit_conversions').delete().eq('id', id);
      if (error) throw error;
    },
    invalidateKeys: [inventoryKeys.conversions],
  });
}

export function useStockBalance() {
  return useQuery({
    queryKey: inventoryKeys.balance,
    queryFn: async (): Promise<StockBalance[]> => {
      const { data, error } = await supabase
        .from('stock_balance')
        .select('*')
        .order('name_en', { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useStockValue(enabled: boolean) {
  return useQuery({
    queryKey: inventoryKeys.value,
    enabled,
    queryFn: async (): Promise<StockValue[]> => {
      const { data, error } = await supabase
        .from('stock_value')
        .select('*')
        .order('name_en', { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useItemPriceHistory(enabled: boolean, itemId?: string) {
  return useQuery({
    queryKey: inventoryKeys.priceHistory(itemId),
    enabled,
    queryFn: async (): Promise<ItemPriceHistory[]> => {
      let q = supabase
        .from('item_price_history')
        .select('*')
        .order('move_date', { ascending: false });
      if (itemId) q = q.eq('item_id', itemId);
      const { data, error } = await q;
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useStockMovements(isSupervisor: boolean, itemId?: string) {
  return useQuery({
    queryKey: [...inventoryKeys.movements(isSupervisor), itemId ?? 'all'],
    queryFn: async (): Promise<(OfficeMovementRow | SupervisorStockMovement)[]> => {
      if (isSupervisor) {
        let q = supabase
          .from('supervisor_stock_movements')
          .select('*')
          .order('move_date', { ascending: false })
          .order('created_at', { ascending: false });
        if (itemId) q = q.eq('item_id', itemId);
        const { data, error } = await q;
        if (error) throw error;
        return data ?? [];
      }

      let q = supabase
        .from('stock_movements')
        .select('*, items:item_id(name_en, unit), events:event_id(id, title, bill_no), vendors:vendor_id(name)')
        .is('deleted_at', null)
        .order('move_date', { ascending: false })
        .order('created_at', { ascending: false });
      if (itemId) q = q.eq('item_id', itemId);
      const { data, error } = await q;
      if (error) throw error;
      return (data ?? []) as unknown as OfficeMovementRow[];
    },
  });
}

type StockMovementInsert = Database['public']['Tables']['stock_movements']['Insert'];

export function useCreateStockMovements() {
  return useCrudMutation({
    mutationFn: async (rows: StockMovementInsert | StockMovementInsert[]) => {
      const list = Array.isArray(rows) ? rows : [rows];
      // Do NOT chain .select() so supervisors (who have no SELECT policy on stock_movements) succeed.
      const { error } = await supabase.from('stock_movements').insert(list);
      if (error) throw error;
    },
    invalidateKeys: [inventoryKeys.all, ['orders'], ['dashboard']],
  });
}

export function useSoftDeleteStockMovement() {
  return useCrudMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('stock_movements')
        .update({ deleted_at: new Date().toISOString() })
        .eq('id', id);
      if (error) throw error;
    },
    invalidateKeys: [inventoryKeys.all, ['orders'], ['dashboard']],
  });
}

export function useSavePurchase() {
  return useCrudMutation({
    mutationFn: async (payload: Json) => {
      const { data, error } = await supabase.rpc('save_purchase', { p: payload });
      if (error) throw error;
      return data;
    },
    invalidateKeys: [
      inventoryKeys.all,
      ['expenses'],
      ['vendors'],
      ['orders'],
      ['cashbook'],
      ['dashboard'],
    ],
  });
}
