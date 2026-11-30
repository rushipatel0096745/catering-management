export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  public: {
    Tables: {
      business_settings: {
        Row: {
          id: number;
          business_name: string;
          address: string | null;
          phone: string | null;
          logo_path: string | null;
          bill_prefix: string;
          bill_footer: string | null;
        };
        Insert: {
          id?: number;
          business_name?: string;
          address?: string | null;
          phone?: string | null;
          logo_path?: string | null;
          bill_prefix?: string;
          bill_footer?: string | null;
        };
        Update: {
          id?: number;
          business_name?: string;
          address?: string | null;
          phone?: string | null;
          logo_path?: string | null;
          bill_prefix?: string;
          bill_footer?: string | null;
        };
        Relationships: [];
      };
      clients: {
        Row: {
          id: string;
          name: string;
          phone: string | null;
          address: string | null;
          notes: string | null;
          created_by: string | null;
          created_at: string;
          updated_at: string;
          deleted_at: string | null;
        };
        Insert: {
          id?: string;
          name: string;
          phone?: string | null;
          address?: string | null;
          notes?: string | null;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
          deleted_at?: string | null;
        };
        Update: {
          id?: string;
          name?: string;
          phone?: string | null;
          address?: string | null;
          notes?: string | null;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
          deleted_at?: string | null;
        };
        Relationships: [];
      };
      dishes: {
        Row: {
          id: string;
          name_en: string;
          name_gu: string | null;
          name_hi: string | null;
          default_price_paise: number | null;
          default_uchak_rate_paise: number | null;
          active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name_en: string;
          name_gu?: string | null;
          name_hi?: string | null;
          default_price_paise?: number | null;
          default_uchak_rate_paise?: number | null;
          active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name_en?: string;
          name_gu?: string | null;
          name_hi?: string | null;
          default_price_paise?: number | null;
          default_uchak_rate_paise?: number | null;
          active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      event_dishes: {
        Row: {
          id: string;
          event_id: string;
          dish_id: string | null;
          dish_name: string | null;
          pricing_mode: Database['public']['Enums']['pricing_mode'];
          quantity: number;
          rate_paise: number | null;
          batch_size: number | null;
          lump_sum_paise: number | null;
          line_total_paise: number;
          note: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          event_id: string;
          dish_id?: string | null;
          dish_name?: string | null;
          pricing_mode?: Database['public']['Enums']['pricing_mode'];
          quantity?: number;
          rate_paise?: number | null;
          batch_size?: number | null;
          lump_sum_paise?: number | null;
          note?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          event_id?: string;
          dish_id?: string | null;
          dish_name?: string | null;
          pricing_mode?: Database['public']['Enums']['pricing_mode'];
          quantity?: number;
          rate_paise?: number | null;
          batch_size?: number | null;
          lump_sum_paise?: number | null;
          note?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      event_extras: {
        Row: {
          id: string;
          event_id: string;
          label: string;
          amount_paise: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          event_id: string;
          label: string;
          amount_paise: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          event_id?: string;
          label?: string;
          amount_paise?: number;
          created_at?: string;
        };
        Relationships: [];
      };
      events: {
        Row: {
          id: string;
          bill_no: number;
          client_id: string | null;
          title: string | null;
          event_type: string | null;
          event_date: string;
          event_time: string | null;
          venue: string | null;
          status: Database['public']['Enums']['event_status'];
          service_type: Database['public']['Enums']['service_type'];
          est_guests: number | null;
          final_guests: number | null;
          discount_paise: number;
          notes: string | null;
          created_by: string | null;
          created_at: string;
          updated_at: string;
          deleted_at: string | null;
        };
        Insert: {
          id?: string;
          bill_no?: number;
          client_id?: string | null;
          title?: string | null;
          event_type?: string | null;
          event_date: string;
          event_time?: string | null;
          venue?: string | null;
          status?: Database['public']['Enums']['event_status'];
          service_type?: Database['public']['Enums']['service_type'];
          est_guests?: number | null;
          final_guests?: number | null;
          discount_paise?: number;
          notes?: string | null;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
          deleted_at?: string | null;
        };
        Update: {
          id?: string;
          bill_no?: number;
          client_id?: string | null;
          title?: string | null;
          event_type?: string | null;
          event_date?: string;
          event_time?: string | null;
          venue?: string | null;
          status?: Database['public']['Enums']['event_status'];
          service_type?: Database['public']['Enums']['service_type'];
          est_guests?: number | null;
          final_guests?: number | null;
          discount_paise?: number;
          notes?: string | null;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
          deleted_at?: string | null;
        };
        Relationships: [];
      };
      expense_categories: {
        Row: {
          id: string;
          name: string;
          active: boolean;
        };
        Insert: {
          id?: string;
          name: string;
          active?: boolean;
        };
        Update: {
          id?: string;
          name?: string;
          active?: boolean;
        };
        Relationships: [];
      };
      pricing_rules: {
        Row: {
          id: string;
          name: string;
          mode: Database['public']['Enums']['pricing_mode'];
          default_rate_paise: number | null;
          batch_size: number | null;
          notes: string | null;
          active: boolean;
        };
        Insert: {
          id?: string;
          name: string;
          mode: Database['public']['Enums']['pricing_mode'];
          default_rate_paise?: number | null;
          batch_size?: number | null;
          notes?: string | null;
          active?: boolean;
        };
        Update: {
          id?: string;
          name?: string;
          mode?: Database['public']['Enums']['pricing_mode'];
          default_rate_paise?: number | null;
          batch_size?: number | null;
          notes?: string | null;
          active?: boolean;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          id: string;
          full_name: string;
          role: Database['public']['Enums']['app_role'];
          active: boolean;
          created_at: string;
        };
        Insert: {
          id: string;
          full_name: string;
          role?: Database['public']['Enums']['app_role'];
          active?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          full_name?: string;
          role?: Database['public']['Enums']['app_role'];
          active?: boolean;
          created_at?: string;
        };
        Relationships: [];
      };
      staff: {
        Row: {
          id: string;
          name: string;
          phone: string | null;
          staff_type: string | null;
          default_pay_type: string | null;
          default_rate_paise: number | null;
          is_team_leader: boolean;
          active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          phone?: string | null;
          staff_type?: string | null;
          default_pay_type?: string | null;
          default_rate_paise?: number | null;
          is_team_leader?: boolean;
          active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          phone?: string | null;
          staff_type?: string | null;
          default_pay_type?: string | null;
          default_rate_paise?: number | null;
          is_team_leader?: boolean;
          active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      units: {
        Row: {
          code: string;
          name: string;
        };
        Insert: {
          code: string;
          name: string;
        };
        Update: {
          code?: string;
          name?: string;
        };
        Relationships: [];
      };
      vendors: {
        Row: {
          id: string;
          name: string;
          phone: string | null;
          notes: string | null;
          created_at: string;
          updated_at: string;
          deleted_at: string | null;
        };
        Insert: {
          id?: string;
          name: string;
          phone?: string | null;
          notes?: string | null;
          created_at?: string;
          updated_at?: string;
          deleted_at?: string | null;
        };
        Update: {
          id?: string;
          name?: string;
          phone?: string | null;
          notes?: string | null;
          created_at?: string;
          updated_at?: string;
          deleted_at?: string | null;
        };
        Relationships: [];
      };
      attendance: {
        Row: {
          id: string;
          event_id: string;
          staff_id: string;
          units: number;
          marked_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          event_id: string;
          staff_id: string;
          units?: number;
          marked_by?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          event_id?: string;
          staff_id?: string;
          units?: number;
          marked_by?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      event_line_dishes: {
        Row: {
          id: string;
          line_id: string;
          dish_id: string | null;
          dish_name: string | null;
          sort_order: number;
          note: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          line_id: string;
          dish_id?: string | null;
          dish_name?: string | null;
          sort_order?: number;
          note?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          line_id?: string;
          dish_id?: string | null;
          dish_name?: string | null;
          sort_order?: number;
          note?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      event_payments: {
        Row: {
          id: string;
          event_id: string;
          amount_paise: number;
          mode: Database['public']['Enums']['pay_mode'];
          paid_on: string;
          note: string | null;
          created_by: string | null;
          created_at: string;
          deleted_at: string | null;
        };
        Insert: {
          id?: string;
          event_id: string;
          amount_paise: number;
          mode?: Database['public']['Enums']['pay_mode'];
          paid_on?: string;
          note?: string | null;
          created_by?: string | null;
          created_at?: string;
          deleted_at?: string | null;
        };
        Update: {
          id?: string;
          event_id?: string;
          amount_paise?: number;
          mode?: Database['public']['Enums']['pay_mode'];
          paid_on?: string;
          note?: string | null;
          created_by?: string | null;
          created_at?: string;
          deleted_at?: string | null;
        };
        Relationships: [];
      };
      expenses: {
        Row: {
          id: string;
          event_id: string | null;
          category_id: string | null;
          vendor_id: string | null;
          description: string | null;
          amount_paise: number;
          mode: Database['public']['Enums']['expense_pay_mode'];
          paid_on: string;
          receipt_path: string | null;
          created_by: string | null;
          created_at: string;
          updated_at: string;
          deleted_at: string | null;
        };
        Insert: {
          id?: string;
          event_id?: string | null;
          category_id?: string | null;
          vendor_id?: string | null;
          description?: string | null;
          amount_paise: number;
          mode?: Database['public']['Enums']['expense_pay_mode'];
          paid_on?: string;
          receipt_path?: string | null;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
          deleted_at?: string | null;
        };
        Update: {
          id?: string;
          event_id?: string | null;
          category_id?: string | null;
          vendor_id?: string | null;
          description?: string | null;
          amount_paise?: number;
          mode?: Database['public']['Enums']['expense_pay_mode'];
          paid_on?: string;
          receipt_path?: string | null;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
          deleted_at?: string | null;
        };
        Relationships: [];
      };
      staff_ledger: {
        Row: {
          id: string;
          staff_id: string;
          event_id: string | null;
          entry_type: Database['public']['Enums']['ledger_type'];
          units: number | null;
          rate_paise: number | null;
          amount_paise: number;
          is_paid: boolean;
          paid_on: string | null;
          settlement_id: string | null;
          entry_date: string;
          note: string | null;
          created_by: string | null;
          created_at: string;
          deleted_at: string | null;
        };
        Insert: {
          id?: string;
          staff_id: string;
          event_id?: string | null;
          entry_type: Database['public']['Enums']['ledger_type'];
          units?: number | null;
          rate_paise?: number | null;
          amount_paise: number;
          is_paid?: boolean;
          paid_on?: string | null;
          settlement_id?: string | null;
          entry_date?: string;
          note?: string | null;
          created_by?: string | null;
          created_at?: string;
          deleted_at?: string | null;
        };
        Update: {
          id?: string;
          staff_id?: string;
          event_id?: string | null;
          entry_type?: Database['public']['Enums']['ledger_type'];
          units?: number | null;
          rate_paise?: number | null;
          amount_paise?: number;
          is_paid?: boolean;
          paid_on?: string | null;
          settlement_id?: string | null;
          entry_date?: string;
          note?: string | null;
          created_by?: string | null;
          created_at?: string;
          deleted_at?: string | null;
        };
        Relationships: [];
      };
      vendor_payments: {
        Row: {
          id: string;
          vendor_id: string;
          amount_paise: number;
          mode: Database['public']['Enums']['pay_mode'];
          paid_on: string;
          note: string | null;
          created_by: string | null;
          created_at: string;
          deleted_at: string | null;
        };
        Insert: {
          id?: string;
          vendor_id: string;
          amount_paise: number;
          mode?: Database['public']['Enums']['pay_mode'];
          paid_on?: string;
          note?: string | null;
          created_by?: string | null;
          created_at?: string;
          deleted_at?: string | null;
        };
        Update: {
          id?: string;
          vendor_id?: string;
          amount_paise?: number;
          mode?: Database['public']['Enums']['pay_mode'];
          paid_on?: string;
          note?: string | null;
          created_by?: string | null;
          created_at?: string;
          deleted_at?: string | null;
        };
        Relationships: [];
      };
    };
    Views: {
      event_financials: {
        Row: {
          event_id: string;
          bill_no: number;
          title: string | null;
          event_date: string;
          status: Database['public']['Enums']['event_status'];
          client_id: string | null;
          menu_total_paise: number;
          extras_paise: number;
          discount_paise: number;
          bill_total_paise: number;
          received_paise: number;
          due_paise: number;
          expenses_paise: number;
          staff_cost_paise: number;
          profit_paise: number;
        };
        Relationships: [];
      };
      staff_public: {
        Row: {
          id: string;
          name: string;
          staff_type: string | null;
          active: boolean;
        };
        Relationships: [];
      };
      supervisor_events: {
        Row: {
          id: string;
          title: string | null;
          event_type: string | null;
          event_date: string;
          event_time: string | null;
          venue: string | null;
          status: Database['public']['Enums']['event_status'];
          est_guests: number | null;
          final_guests: number | null;
        };
        Relationships: [];
      };
      supervisor_menu: {
        Row: {
          event_id: string;
          dish_id: string | null;
          dish_name: string | null;
          name_gu: string | null;
          quantity: number;
          parent_line_id: string | null;
        };
        Relationships: [];
      };
      staff_balances: {
        Row: {
          staff_id: string;
          name: string;
          unpaid_earnings_paise: number;
          paid_earnings_paise: number;
          advances_paise: number;
          deductions_paise: number;
          adjustments_paise: number;
          net_due_paise: number;
        };
        Relationships: [];
      };
      vendor_balances: {
        Row: {
          vendor_id: string;
          name: string;
          credit_purchases_paise: number;
          paid_paise: number;
          payable_paise: number;
        };
        Relationships: [];
      };
    };
    Functions: {
      current_app_role: {
        Args: Record<PropertyKey, never>;
        Returns: Database['public']['Enums']['app_role'] | null;
      };
      save_event: {
        Args: { p: Json };
        Returns: string;
      };
    };
    Enums: {
      app_role: 'owner' | 'manager' | 'accountant' | 'supervisor';
      event_status:
        | 'enquiry'
        | 'quotation'
        | 'confirmed'
        | 'in_progress'
        | 'completed'
        | 'settled'
        | 'cancelled';
      service_type: 'full_service' | 'labour_only' | 'hybrid';
      pricing_mode:
        | 'direct'
        | 'per_plate'
        | 'per_dish'
        | 'uchak_per_dish'
        | 'uchak_per_batch'
        | 'uchak_per_event'
        | 'lump_sum';
      pay_mode: 'cash' | 'online' | 'cheque';
      expense_pay_mode: 'cash' | 'online' | 'cheque' | 'credit';
      item_kind: 'storable' | 'perishable';
      stock_move_type: 'purchase' | 'issue' | 'return' | 'wastage' | 'adjustment';
      equip_move_type: 'issue' | 'return' | 'loss' | 'damage';
      ledger_type: 'earning' | 'advance' | 'deduction' | 'adjustment';
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

export type AppRole = Database['public']['Enums']['app_role'];
export type PricingMode = Database['public']['Enums']['pricing_mode'];
export type Profile = Database['public']['Tables']['profiles']['Row'];
export type Dish = Database['public']['Tables']['dishes']['Row'];
export type Staff = Database['public']['Tables']['staff']['Row'];
export type StaffPublic = Database['public']['Views']['staff_public']['Row'];
export type Vendor = Database['public']['Tables']['vendors']['Row'];
export type BusinessSettings = Database['public']['Tables']['business_settings']['Row'];
export type ExpenseCategory = Database['public']['Tables']['expense_categories']['Row'];
export type Unit = Database['public']['Tables']['units']['Row'];
export type PricingRule = Database['public']['Tables']['pricing_rules']['Row'];
export type Client = Database['public']['Tables']['clients']['Row'];
export type EventRow = Database['public']['Tables']['events']['Row'];
export type EventDish = Database['public']['Tables']['event_dishes']['Row'];
// `event_dishes` holds the order lines of one event (see AGENTS.md).
export type OrderLine = EventDish;
export type EventExtra = Database['public']['Tables']['event_extras']['Row'];
export type EventStatus = Database['public']['Enums']['event_status'];
export type ServiceType = Database['public']['Enums']['service_type'];
export type EventFinancials = Database['public']['Views']['event_financials']['Row'];
export type SupervisorEvent = Database['public']['Views']['supervisor_events']['Row'];
export type SupervisorMenu = Database['public']['Views']['supervisor_menu']['Row'];
export type PayMode = Database['public']['Enums']['pay_mode'];
export type ExpensePayMode = Database['public']['Enums']['expense_pay_mode'];
export type LedgerType = Database['public']['Enums']['ledger_type'];
export type Attendance = Database['public']['Tables']['attendance']['Row'];
export type StaffLedger = Database['public']['Tables']['staff_ledger']['Row'];
export type StaffBalance = Database['public']['Views']['staff_balances']['Row'];
export type EventLineDish = Database['public']['Tables']['event_line_dishes']['Row'];
export type EventPayment = Database['public']['Tables']['event_payments']['Row'];
export type Expense = Database['public']['Tables']['expenses']['Row'];
export type VendorPayment = Database['public']['Tables']['vendor_payments']['Row'];
export type VendorBalance = Database['public']['Views']['vendor_balances']['Row'];
