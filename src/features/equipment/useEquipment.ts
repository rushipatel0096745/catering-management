import { useQuery } from '@tanstack/react-query';
import { useCrudMutation } from '@/hooks/useCrudMutation';
import { supabase } from '@/lib/supabase';
import type {
  Database,
  Equipment,
  EquipmentMovement,
  EquipmentStatus,
  EventEquipmentOut,
} from '@/types/database';

export const equipmentKeys = {
  all: ['equipment'] as const,
  status: ['equipment', 'status'] as const,
  list: ['equipment', 'list'] as const,
  movements: (equipmentId?: string) => ['equipment', 'movements', equipmentId ?? 'all'] as const,
  eventOut: (eventId: string) => ['equipment', 'eventOut', eventId] as const,
};

export interface EquipmentMovementDetail extends EquipmentMovement {
  events?: { id: string; title: string | null; bill_no: number } | null;
  profiles?: { full_name: string } | null;
}

export function useEquipmentStatus() {
  return useQuery({
    queryKey: equipmentKeys.status,
    queryFn: async (): Promise<EquipmentStatus[]> => {
      const { data, error } = await supabase
        .from('equipment_status')
        .select('*')
        .order('name', { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useEquipmentList() {
  return useQuery({
    queryKey: equipmentKeys.list,
    queryFn: async (): Promise<Equipment[]> => {
      const { data, error } = await supabase
        .from('equipment')
        .select('*')
        .order('name', { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useEquipmentMovements(equipmentId: string | undefined) {
  return useQuery({
    queryKey: equipmentKeys.movements(equipmentId),
    enabled: Boolean(equipmentId),
    queryFn: async (): Promise<EquipmentMovementDetail[]> => {
      if (!equipmentId) return [];
      const { data, error } = await supabase
        .from('equipment_movements')
        .select('*, events:event_id(id, title, bill_no), profiles:created_by(full_name)')
        .eq('equipment_id', equipmentId)
        .order('move_date', { ascending: false })
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data ?? []) as unknown as EquipmentMovementDetail[];
    },
  });
}

export function useEventEquipmentOut(eventId: string | undefined) {
  return useQuery({
    queryKey: equipmentKeys.eventOut(eventId ?? ''),
    enabled: Boolean(eventId),
    queryFn: async (): Promise<EventEquipmentOut[]> => {
      if (!eventId) return [];
      const { data, error } = await supabase
        .from('event_equipment_out')
        .select('*')
        .eq('event_id', eventId)
        .order('name', { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useCreateEquipment() {
  return useCrudMutation({
    mutationFn: async (payload: Database['public']['Tables']['equipment']['Insert']) => {
      const { data, error } = await supabase.from('equipment').insert(payload).select().single();
      if (error) throw error;
      return data;
    },
    invalidateKeys: [equipmentKeys.all],
  });
}

export function useUpdateEquipment() {
  return useCrudMutation({
    mutationFn: async ({
      id,
      ...payload
    }: Database['public']['Tables']['equipment']['Update'] & { id: string }) => {
      const { data, error } = await supabase
        .from('equipment')
        .update(payload)
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    invalidateKeys: [equipmentKeys.all],
  });
}

export function useCreateEquipmentMovements() {
  return useCrudMutation({
    mutationFn: async (
      rows: Database['public']['Tables']['equipment_movements']['Insert'][],
    ) => {
      if (rows.length === 0) return;
      // Do NOT chain .select() so supervisors can insert without returning rows.
      const { error } = await supabase.from('equipment_movements').insert(rows);
      if (error) throw error;
    },
    invalidateKeys: [equipmentKeys.all],
  });
}

export function useDeleteEquipmentMovement() {
  return useCrudMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('equipment_movements').delete().eq('id', id);
      if (error) throw error;
    },
    invalidateKeys: [equipmentKeys.all],
  });
}
