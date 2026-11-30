import type {
  AppRole,
  CashBookRow,
  EquipMoveType,
  EventStatus,
  ExpensePayMode,
  ItemKind,
  LedgerType,
  PayMode,
  PricingMode,
  ServiceType,
  StockMoveType,
} from '@/types/database';

export const ROLE_KEY: Record<AppRole, string> = {
  owner: 'roles.owner',
  manager: 'roles.manager',
  accountant: 'roles.accountant',
  supervisor: 'roles.supervisor',
};

export const EVENT_STATUS_KEY: Record<EventStatus, string> = {
  enquiry: 'orders.statuses.enquiry',
  quotation: 'orders.statuses.quotation',
  confirmed: 'orders.statuses.confirmed',
  in_progress: 'orders.statuses.in_progress',
  completed: 'orders.statuses.completed',
  settled: 'orders.statuses.settled',
  cancelled: 'orders.statuses.cancelled',
};

export const SERVICE_TYPE_KEY: Record<ServiceType, string> = {
  full_service: 'orders.serviceTypes.full_service',
  labour_only: 'orders.serviceTypes.labour_only',
  hybrid: 'orders.serviceTypes.hybrid',
};

export const PRICING_MODE_KEY: Record<PricingMode, string> = {
  direct: 'settings.pricingRules.modes.direct',
  per_plate: 'settings.pricingRules.modes.per_plate',
  per_dish: 'settings.pricingRules.modes.per_dish',
  uchak_per_dish: 'settings.pricingRules.modes.uchak_per_dish',
  uchak_per_batch: 'settings.pricingRules.modes.uchak_per_batch',
  uchak_per_event: 'settings.pricingRules.modes.uchak_per_event',
  lump_sum: 'settings.pricingRules.modes.lump_sum',
};

export const PAY_MODE_KEY: Record<PayMode, string> = {
  cash: 'payments.modes.cash',
  online: 'payments.modes.online',
  cheque: 'payments.modes.cheque',
};

export const EXPENSE_PAY_MODE_KEY: Record<ExpensePayMode, string> = {
  cash: 'expenses.modes.cash',
  online: 'expenses.modes.online',
  cheque: 'expenses.modes.cheque',
  credit: 'expenses.modes.credit',
};

export const STAFF_PAY_TYPE_KEY: Record<string, string> = {
  per_event: 'staff.payTypes.per_event',
  daily: 'staff.payTypes.daily',
  per_dish: 'staff.payTypes.per_dish',
  monthly: 'staff.payTypes.monthly',
  team: 'staff.payTypes.team',
};

export const LEDGER_TYPE_KEY: Record<LedgerType, string> = {
  earning: 'staff.ledger.types.earning',
  advance: 'staff.ledger.types.advance',
  deduction: 'staff.ledger.types.deduction',
  adjustment: 'staff.ledger.types.adjustment',
};

export const LEDGER_ADD_TITLE_KEY: Record<LedgerType, string> = {
  earning: 'staff.ledger.addTitle.earning',
  advance: 'staff.ledger.addTitle.advance',
  deduction: 'staff.ledger.addTitle.deduction',
  adjustment: 'staff.ledger.addTitle.adjustment',
};

export const ITEM_KIND_KEY: Record<ItemKind, string> = {
  storable: 'inventory.kinds.storable',
  perishable: 'inventory.kinds.perishable',
};

export const STOCK_MOVE_TYPE_KEY: Record<StockMoveType, string> = {
  purchase: 'inventory.moveTypes.purchase',
  issue: 'inventory.moveTypes.issue',
  return: 'inventory.moveTypes.return',
  wastage: 'inventory.moveTypes.wastage',
  adjustment: 'inventory.moveTypes.adjustment',
};

export const EQUIP_MOVE_TYPE_KEY: Record<EquipMoveType, string> = {
  issue: 'equipment.moveTypes.issue',
  return: 'equipment.moveTypes.return',
  loss: 'equipment.moveTypes.loss',
  damage: 'equipment.moveTypes.damage',
};

export const CASH_ACCOUNT_KEY: Record<'all' | 'cash' | 'bank', string> = {
  all: 'cashbook.accounts.all',
  cash: 'cashbook.accounts.cash',
  bank: 'cashbook.accounts.bank',
};

export const CASH_SOURCE_KEY: Record<CashBookRow['source'], string> = {
  client_payment: 'cashbook.sources.client_payment',
  expense: 'cashbook.sources.expense',
  vendor_payment: 'cashbook.sources.vendor_payment',
  staff_advance: 'cashbook.sources.staff_advance',
  staff_payout: 'cashbook.sources.staff_payout',
  manual: 'cashbook.sources.manual',
};

export const REPORT_PRESET_KEY: Record<
  'this_month' | 'last_month' | 'last_30_days' | 'this_fy' | 'last_fy' | 'custom',
  string
> = {
  this_month: 'reports.presets.this_month',
  last_month: 'reports.presets.last_month',
  last_30_days: 'reports.presets.last_30_days',
  this_fy: 'reports.presets.this_fy',
  last_fy: 'reports.presets.last_fy',
  custom: 'reports.presets.custom',
};

export const REPORT_TAB_KEY: Record<
  'profit' | 'pnl' | 'expenses' | 'staff' | 'dues' | 'variance',
  string
> = {
  profit: 'reports.tabs.profit',
  pnl: 'reports.tabs.pnl',
  expenses: 'reports.tabs.expenses',
  staff: 'reports.tabs.staff',
  dues: 'reports.tabs.dues',
  variance: 'reports.tabs.variance',
};

export const EXPENSE_GROUP_KEY: Record<
  'category' | 'vendor' | 'event' | 'mode' | 'month',
  string
> = {
  category: 'reports.expenseGroups.category',
  vendor: 'reports.expenseGroups.vendor',
  event: 'reports.expenseGroups.event',
  mode: 'reports.expenseGroups.mode',
  month: 'reports.expenseGroups.month',
};

export const AGE_BUCKET_KEY: Record<'0_30' | '31_60' | '61_90' | 'over_90', string> = {
  '0_30': 'reports.ageBuckets.0_30',
  '31_60': 'reports.ageBuckets.31_60',
  '61_90': 'reports.ageBuckets.61_90',
  over_90: 'reports.ageBuckets.over_90',
};

export const ORDER_TAB_KEY: Record<
  'menu' | 'payments' | 'expenses' | 'staff' | 'stock' | 'bill',
  string
> = {
  menu: 'orders.detail.tabs.menu',
  payments: 'orders.detail.tabs.payments',
  expenses: 'orders.detail.tabs.expenses',
  staff: 'orders.detail.tabs.staff',
  stock: 'orders.detail.tabs.stock',
  bill: 'orders.detail.tabs.bill',
};

export const BILL_TYPE_KEY: Record<'bill' | 'quotation', string> = {
  bill: 'bill.types.bill',
  quotation: 'bill.types.quotation',
};

export const BILL_LAYOUT_KEY: Record<'summary' | 'itemised', string> = {
  summary: 'bill.layouts.summary',
  itemised: 'bill.layouts.itemised',
};
