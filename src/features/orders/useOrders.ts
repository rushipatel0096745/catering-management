import { useQuery } from '@tanstack/react-query';
import { useCrudMutation } from '@/hooks/useCrudMutation';
import { supabase } from '@/lib/supabase';
import type {
  Client,
  EventExtra,
  EventFinancials,
  EventLineDish,
  EventRow,
  EventStatus,
  Json,
  OrderLine,
  PricingMode,
  ServiceType,
  SupervisorEvent,
  SupervisorMenu,
} from '@/types/database';

export const ordersKeys = {
  all: ['orders'] as const,
  clients: ['clients'] as const,
  detail: (id: string) => ['orders', id] as const,
  sameDate: (date: string) => ['orders', 'sameDate', date] as const,
};

export function useClientsList() {
  return useQuery({
    queryKey: ordersKeys.clients,
    queryFn: async (): Promise<Client[]> => {
      const { data, error } = await supabase
        .from('clients')
        .select('*')
        .is('deleted_at', null)
        .order('name', { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useCreateClient() {
  return useCrudMutation({
    mutationFn: async (payload: { name: string; phone?: string | null }) => {
      const { data, error } = await supabase
        .from('clients')
        .insert(payload)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    invalidateKeys: [ordersKeys.clients],
  });
}

export interface OrderListRow extends EventFinancials {
  client_name: string | null;
}

export function useOrdersList() {
  return useQuery({
    queryKey: ordersKeys.all,
    queryFn: async (): Promise<OrderListRow[]> => {
      const [{ data: financials, error: finErr }, { data: clients, error: cliErr }] =
        await Promise.all([
          supabase
            .from('event_financials')
            .select('*')
            .order('event_date', { ascending: false })
            .order('bill_no', { ascending: false }),
          supabase.from('clients').select('id, name').is('deleted_at', null),
        ]);

      if (finErr) throw finErr;
      if (cliErr) throw cliErr;

      const clientMap = new Map((clients ?? []).map((c) => [c.id, c.name]));
      return (financials ?? []).map((row) => ({
        ...row,
        client_name: row.client_id ? (clientMap.get(row.client_id) ?? null) : null,
      }));
    },
  });
}

export function useSameDateOrders(eventDate: string, excludeId?: string) {
  return useQuery({
    queryKey: ordersKeys.sameDate(eventDate),
    enabled: Boolean(eventDate),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('events')
        .select('id, bill_no, title, status')
        .eq('event_date', eventDate)
        .is('deleted_at', null)
        .neq('status', 'cancelled');

      if (error) throw error;
      return (data ?? []).filter((e) => e.id !== excludeId);
    },
  });
}

export interface OrderLineInclude extends EventLineDish {
  dish_en?: string | null;
  dish_gu?: string | null;
}

export interface OrderLineDetail extends OrderLine {
  dish_en?: string | null;
  dish_gu?: string | null;
  includes: OrderLineInclude[];
}

export interface OfficeOrderDetail {
  kind: 'office';
  event: EventRow;
  financials: EventFinancials | null;
  client: Client | null;
  lines: OrderLineDetail[];
  extras: EventExtra[];
}

export interface SupervisorOrderDetail {
  kind: 'supervisor';
  event: SupervisorEvent;
  menu: SupervisorMenu[];
}

export type OrderDetailData = OfficeOrderDetail | SupervisorOrderDetail;

export function useOrderDetail(id: string | undefined, isSupervisor: boolean) {
  return useQuery({
    queryKey: ordersKeys.detail(id ?? ''),
    enabled: Boolean(id),
    queryFn: async (): Promise<OrderDetailData> => {
      if (!id) throw new Error('Missing order id');

      if (isSupervisor) {
        const [{ data: ev, error: evErr }, { data: menu, error: menuErr }] =
          await Promise.all([
            supabase.from('supervisor_events').select('*').eq('id', id).single(),
            supabase.from('supervisor_menu').select('*').eq('event_id', id),
          ]);
        if (evErr) throw evErr;
        if (menuErr) throw menuErr;
        return { kind: 'supervisor', event: ev, menu: menu ?? [] };
      }

      const [
        { data: event, error: evErr },
        { data: financials, error: finErr },
        { data: lines, error: linesErr },
        { data: extras, error: extErr },
        { data: dishes, error: dishesErr },
      ] = await Promise.all([
        supabase
          .from('events')
          .select('*')
          .eq('id', id)
          .is('deleted_at', null)
          .single(),
        supabase.from('event_financials').select('*').eq('event_id', id).maybeSingle(),
        supabase
          .from('event_dishes')
          .select('*')
          .eq('event_id', id)
          .order('created_at', { ascending: true }),
        supabase
          .from('event_extras')
          .select('*')
          .eq('event_id', id)
          .order('created_at', { ascending: true }),
        supabase.from('dishes').select('id, name_en, name_gu'),
      ]);

      if (evErr) throw evErr;
      if (finErr) throw finErr;
      if (linesErr) throw linesErr;
      if (extErr) throw extErr;
      if (dishesErr) throw dishesErr;

      let client: Client | null = null;
      if (event.client_id) {
        const { data: c } = await supabase
          .from('clients')
          .select('*')
          .eq('id', event.client_id)
          .maybeSingle();
        client = c;
      }

      const lineIds = (lines ?? []).map((l) => l.id);
      let lineIncludes: EventLineDish[] = [];
      if (lineIds.length > 0) {
        const { data: incData, error: incErr } = await supabase
          .from('event_line_dishes')
          .select('*')
          .in('line_id', lineIds)
          .order('sort_order', { ascending: true });
        if (incErr) throw incErr;
        lineIncludes = incData ?? [];
      }

      const dishMap = new Map((dishes ?? []).map((d) => [d.id, d]));
      const includesByLine = new Map<string, OrderLineInclude[]>();
      for (const inc of lineIncludes) {
        const d = inc.dish_id ? dishMap.get(inc.dish_id) : undefined;
        const enriched: OrderLineInclude = {
          ...inc,
          dish_en: d?.name_en ?? null,
          dish_gu: d?.name_gu ?? null,
        };
        const arr = includesByLine.get(inc.line_id) ?? [];
        arr.push(enriched);
        includesByLine.set(inc.line_id, arr);
      }

      return {
        kind: 'office',
        event,
        financials,
        client,
        lines: (lines ?? []).map((l) => {
          const d = l.dish_id ? dishMap.get(l.dish_id) : undefined;
          return {
            ...l,
            dish_en: d?.name_en ?? null,
            dish_gu: d?.name_gu ?? null,
            includes: includesByLine.get(l.id) ?? [],
          };
        }),
        extras: extras ?? [],
      };
    },
  });
}

export interface SaveEventPayload {
  id?: string;
  client_id: string | null;
  title: string | null;
  event_type: string | null;
  event_date: string;
  event_time: string | null;
  venue: string | null;
  status?: EventStatus;
  service_type: ServiceType;
  est_guests: number | null;
  final_guests: number | null;
  discount_paise: number;
  notes: string | null;
  lines: {
    dish_id: string | null;
    dish_name: string | null;
    pricing_mode: PricingMode;
    quantity: number;
    rate_paise: number | null;
    batch_size: number | null;
    lump_sum_paise: number | null;
    note: string | null;
    includes?: {
      dish_id: string | null;
      dish_name: string | null;
      sort_order: number;
      note: string | null;
    }[];
  }[];
  extras: {
    label: string;
    amount_paise: number;
  }[];
}

export function useSaveEvent() {
  return useCrudMutation({
    mutationFn: async (payload: SaveEventPayload): Promise<string> => {
      const { data, error } = await supabase.rpc('save_event', {
        p: payload as unknown as Json,
      });
      if (error) throw error;
      return data;
    },
    invalidateKeys: [ordersKeys.all],
  });
}

export function useUpdateOrderStatus(eventId: string) {
  return useCrudMutation({
    mutationFn: async (status: EventStatus) => {
      const { error } = await supabase
        .from('events')
        .update({ status })
        .eq('id', eventId);
      if (error) throw error;
      return status;
    },
    invalidateKeys: [ordersKeys.all, ordersKeys.detail(eventId)],
  });
}
