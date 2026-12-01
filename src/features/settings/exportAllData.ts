import { exportSheetsToExcel, type ExcelCell, type ExcelSheet } from '@/features/reports/exportExcel';
import { supabase } from '@/lib/supabase';
import type { Database } from '@/types/database';

const PAGE_SIZE = 1000;

type Tables = Database['public']['Tables'];
type Views = Database['public']['Views'];

function paiseToRupees(paise: number | null | undefined): number | null {
  if (paise === null || paise === undefined) return null;
  return Number((paise / 100).toFixed(2));
}

function toExcelDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const normalized = value.length === 10 ? `${value}T00:00:00` : value;
  const d = new Date(normalized);
  return Number.isNaN(d.getTime()) ? null : d;
}

async function fetchAllPages<T>(
  fetchPage: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await fetchPage(from, from + PAGE_SIZE - 1);
    if (error) throw new Error(error.message);
    if (!data || data.length === 0) break;
    rows.push(...data);
    if (data.length < PAGE_SIZE) break;
  }
  return rows;
}

export type ExportProgress = {
  step: number;
  total: number;
  sheet: string;
};

export async function exportAllDataToExcel(onProgress?: (progress: ExportProgress) => void) {
  const total = 8;
  const report = (step: number, sheet: string) => onProgress?.({ step, total, sheet });

  report(1, 'Orders');
  const [events, lines] = await Promise.all([
    fetchAllPages<Tables['events']['Row']>((from, to) =>
      supabase
        .from('events')
        .select('*')
        .is('deleted_at', null)
        .order('event_date', { ascending: false })
        .order('id', { ascending: true })
        .range(from, to),
    ),
    fetchAllPages<Tables['event_dishes']['Row']>((from, to) =>
      supabase
        .from('event_dishes')
        .select('*')
        .order('event_id', { ascending: true })
        .order('id', { ascending: true })
        .range(from, to),
    ),
  ]);

  const linesByEvent = new Map<string, Tables['event_dishes']['Row'][]>();
  for (const line of lines) {
    const list = linesByEvent.get(line.event_id) ?? [];
    list.push(line);
    linesByEvent.set(line.event_id, list);
  }

  const orderRows: Record<string, ExcelCell>[] = [];
  for (const ev of events) {
    const evLines = linesByEvent.get(ev.id);
    const base = {
      'Bill No': ev.bill_no,
      'Event Date': toExcelDate(ev.event_date),
      Title: ev.title ?? '',
      Venue: ev.venue ?? '',
      Status: ev.status,
      'Service Type': ev.service_type,
      'Est Guests': ev.est_guests ?? null,
      'Final Guests': ev.final_guests ?? null,
      'Discount (Rs)': paiseToRupees(ev.discount_paise),
    };
    if (!evLines || evLines.length === 0) {
      orderRows.push({
        ...base,
        'Dish / Line': '',
        'Pricing Mode': '',
        Quantity: null,
        'Rate (Rs)': null,
        'Lump Sum (Rs)': null,
        'Line Total (Rs)': null,
        'Line Note': '',
      });
    } else {
      for (const l of evLines) {
        orderRows.push({
          ...base,
          'Dish / Line': l.dish_name ?? '',
          'Pricing Mode': l.pricing_mode,
          Quantity: l.quantity,
          'Rate (Rs)': paiseToRupees(l.rate_paise),
          'Lump Sum (Rs)': paiseToRupees(l.lump_sum_paise),
          'Line Total (Rs)': paiseToRupees(l.line_total_paise),
          'Line Note': l.note ?? '',
        });
      }
    }
  }

  report(2, 'Payments');
  const payments = await fetchAllPages<Tables['event_payments']['Row']>((from, to) =>
    supabase
      .from('event_payments')
      .select('*')
      .is('deleted_at', null)
      .order('paid_on', { ascending: false })
      .order('id', { ascending: true })
      .range(from, to),
  );

  report(3, 'Expenses');
  const expenses = await fetchAllPages<Tables['expenses']['Row']>((from, to) =>
    supabase
      .from('expenses')
      .select('*')
      .is('deleted_at', null)
      .order('paid_on', { ascending: false })
      .order('id', { ascending: true })
      .range(from, to),
  );

  report(4, 'Staff Ledger');
  const staffLedger = await fetchAllPages<Tables['staff_ledger']['Row']>((from, to) =>
    supabase
      .from('staff_ledger')
      .select('*')
      .is('deleted_at', null)
      .order('entry_date', { ascending: false })
      .order('id', { ascending: true })
      .range(from, to),
  );

  report(5, 'Stock Movements');
  const stockMovements = await fetchAllPages<Tables['stock_movements']['Row']>((from, to) =>
    supabase
      .from('stock_movements')
      .select('*')
      .is('deleted_at', null)
      .order('move_date', { ascending: false })
      .order('id', { ascending: true })
      .range(from, to),
  );

  report(6, 'Vendors');
  const vendors = await fetchAllPages<Tables['vendors']['Row']>((from, to) =>
    supabase
      .from('vendors')
      .select('*')
      .is('deleted_at', null)
      .order('name', { ascending: true })
      .order('id', { ascending: true })
      .range(from, to),
  );

  report(7, 'Dishes');
  const dishes = await fetchAllPages<Tables['dishes']['Row']>((from, to) =>
    supabase
      .from('dishes')
      .select('*')
      .order('name_en', { ascending: true })
      .order('id', { ascending: true })
      .range(from, to),
  );

  report(8, 'Cash Book');
  const cashBook = await fetchAllPages<Views['cash_book']['Row']>((from, to) =>
    supabase
      .from('cash_book')
      .select('*')
      .order('entry_date', { ascending: false })
      .order('ref_id', { ascending: true })
      .range(from, to),
  );

  const sheets: ExcelSheet[] = [
    { name: 'Orders', rows: orderRows },
    {
      name: 'Payments',
      rows: payments.map((p) => ({
        Date: toExcelDate(p.paid_on),
        'Event ID': p.event_id,
        'Amount (Rs)': paiseToRupees(p.amount_paise),
        Mode: p.mode,
        Note: p.note ?? '',
      })),
    },
    {
      name: 'Expenses',
      rows: expenses.map((e) => ({
        Date: toExcelDate(e.paid_on),
        'Amount (Rs)': paiseToRupees(e.amount_paise),
        Mode: e.mode,
        Description: e.description ?? '',
        'Stock Purchase': e.is_stock_purchase ? 'Yes' : 'No',
        'Event ID': e.event_id ?? '',
        'Vendor ID': e.vendor_id ?? '',
      })),
    },
    {
      name: 'Staff Ledger',
      rows: staffLedger.map((s) => ({
        Date: toExcelDate(s.entry_date),
        'Staff ID': s.staff_id,
        Type: s.entry_type,
        'Amount (Rs)': paiseToRupees(s.amount_paise),
        'Cash Mode': s.cash_mode,
        Paid: s.is_paid ? 'Yes' : 'No',
        'Paid On': toExcelDate(s.paid_on),
        Note: s.note ?? '',
      })),
    },
    {
      name: 'Stock Movements',
      rows: stockMovements.map((m) => ({
        Date: toExcelDate(m.move_date),
        'Item ID': m.item_id,
        Type: m.move_type,
        Quantity: m.qty,
        'Unit Cost (Rs)': paiseToRupees(m.unit_cost_paise),
        Note: m.note ?? '',
      })),
    },
    {
      name: 'Vendors',
      rows: vendors.map((v) => ({
        Name: v.name,
        Phone: v.phone ?? '',
        Notes: v.notes ?? '',
        Created: toExcelDate(v.created_at),
      })),
    },
    {
      name: 'Dishes',
      rows: dishes.map((d) => ({
        'Name (EN)': d.name_en,
        'Name (GU)': d.name_gu ?? '',
        'Name (HI)': d.name_hi ?? '',
        'Default Price (Rs)': paiseToRupees(d.default_price_paise),
        'Default Uchak (Rs)': paiseToRupees(d.default_uchak_rate_paise),
        Active: d.active ? 'Yes' : 'No',
      })),
    },
    {
      name: 'Cash Book',
      rows: cashBook.map((c) => ({
        Date: toExcelDate(c.entry_date),
        Account: c.account ?? '',
        Direction: c.direction ?? '',
        Source: c.source ?? '',
        Label: c.label ?? '',
        'Amount (Rs)': paiseToRupees(c.amount_paise),
        Mode: c.mode ?? '',
        Note: c.note ?? '',
      })),
    },
  ];

  const today = new Date().toISOString().slice(0, 10);
  exportSheetsToExcel(`catering-export-${today}.xlsx`, sheets);
}
