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
          books_start_date: string | null;
          opening_cash_paise: number;
          opening_bank_paise: number;
          daily_event_limit: number;
        };
        Insert: {
          id?: number;
          business_name?: string;
          address?: string | null;
          phone?: string | null;
          logo_path?: string | null;
          bill_prefix?: string;
          bill_footer?: string | null;
          books_start_date?: string | null;
          opening_cash_paise?: number;
          opening_bank_paise?: number;
          daily_event_limit?: number;
        };
        Update: {
          id?: number;
          business_name?: string;
          address?: string | null;
          phone?: string | null;
          logo_path?: string | null;
          bill_prefix?: string;
          bill_footer?: string | null;
          books_start_date?: string | null;
          opening_cash_paise?: number;
          opening_bank_paise?: number;
          daily_event_limit?: number;
        };
        Relationships: [];
      };
      calendar_blocks: {
        Row: {
          id: string;
          start_date: string;
          end_date: string;
          title: string;
          notes: string | null;
          created_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          start_date: string;
          end_date: string;
          title: string;
          notes?: string | null;
          created_by?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          start_date?: string;
          end_date?: string;
          title?: string;
          notes?: string | null;
          created_by?: string | null;
          created_at?: string;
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
          is_stock_purchase: boolean;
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
          is_stock_purchase?: boolean;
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
          is_stock_purchase?: boolean;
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
          cash_mode: Database['public']['Enums']['pay_mode'];
          settled_mode: Database['public']['Enums']['pay_mode'] | null;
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
          cash_mode?: Database['public']['Enums']['pay_mode'];
          settled_mode?: Database['public']['Enums']['pay_mode'] | null;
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
          cash_mode?: Database['public']['Enums']['pay_mode'];
          settled_mode?: Database['public']['Enums']['pay_mode'] | null;
          entry_date?: string;
          note?: string | null;
          created_by?: string | null;
          created_at?: string;
          deleted_at?: string | null;
        };
        Relationships: [];
      };
      cash_entries: {
        Row: {
          id: string;
          entry_date: string;
          direction: 'in' | 'out';
          mode: Database['public']['Enums']['pay_mode'];
          amount_paise: number;
          category: string | null;
          note: string | null;
          created_by: string | null;
          created_at: string;
          deleted_at: string | null;
        };
        Insert: {
          id?: string;
          entry_date?: string;
          direction: 'in' | 'out';
          mode?: Database['public']['Enums']['pay_mode'];
          amount_paise: number;
          category?: string | null;
          note?: string | null;
          created_by?: string | null;
          created_at?: string;
          deleted_at?: string | null;
        };
        Update: {
          id?: string;
          entry_date?: string;
          direction?: 'in' | 'out';
          mode?: Database['public']['Enums']['pay_mode'];
          amount_paise?: number;
          category?: string | null;
          note?: string | null;
          created_by?: string | null;
          created_at?: string;
          deleted_at?: string | null;
        };
        Relationships: [];
      };
      items: {
        Row: {
          id: string;
          name_en: string;
          name_gu: string | null;
          name_hi: string | null;
          kind: Database['public']['Enums']['item_kind'];
          unit: string;
          min_stock: number;
          active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name_en: string;
          name_gu?: string | null;
          name_hi?: string | null;
          kind?: Database['public']['Enums']['item_kind'];
          unit: string;
          min_stock?: number;
          active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name_en?: string;
          name_gu?: string | null;
          name_hi?: string | null;
          kind?: Database['public']['Enums']['item_kind'];
          unit?: string;
          min_stock?: number;
          active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      item_unit_conversions: {
        Row: {
          id: string;
          item_id: string;
          unit: string;
          factor: number;
        };
        Insert: {
          id?: string;
          item_id: string;
          unit: string;
          factor: number;
        };
        Update: {
          id?: string;
          item_id?: string;
          unit?: string;
          factor?: number;
        };
        Relationships: [];
      };
      recipes: {
        Row: {
          id: string;
          dish_id: string;
          item_id: string;
          qty_per_100: number;
        };
        Insert: {
          id?: string;
          dish_id: string;
          item_id: string;
          qty_per_100: number;
        };
        Update: {
          id?: string;
          dish_id?: string;
          item_id?: string;
          qty_per_100?: number;
        };
        Relationships: [];
      };
      stock_movements: {
        Row: {
          id: string;
          item_id: string;
          event_id: string | null;
          move_type: Database['public']['Enums']['stock_move_type'];
          qty: number;
          unit_cost_paise: number | null;
          vendor_id: string | null;
          expense_id: string | null;
          move_date: string;
          note: string | null;
          created_by: string | null;
          created_at: string;
          deleted_at: string | null;
        };
        Insert: {
          id?: string;
          item_id: string;
          event_id?: string | null;
          move_type: Database['public']['Enums']['stock_move_type'];
          qty: number;
          unit_cost_paise?: number | null;
          vendor_id?: string | null;
          expense_id?: string | null;
          move_date?: string;
          note?: string | null;
          created_by?: string | null;
          created_at?: string;
          deleted_at?: string | null;
        };
        Update: {
          id?: string;
          item_id?: string;
          event_id?: string | null;
          move_type?: Database['public']['Enums']['stock_move_type'];
          qty?: number;
          unit_cost_paise?: number | null;
          vendor_id?: string | null;
          expense_id?: string | null;
          move_date?: string;
          note?: string | null;
          created_by?: string | null;
          created_at?: string;
          deleted_at?: string | null;
        };
        Relationships: [];
      };
      equipment: {
        Row: {
          id: string;
          name: string;
          total_qty: number;
          active: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          total_qty?: number;
          active?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          total_qty?: number;
          active?: boolean;
          created_at?: string;
        };
        Relationships: [];
      };
      equipment_movements: {
        Row: {
          id: string;
          equipment_id: string;
          event_id: string | null;
          move_type: Database['public']['Enums']['equip_move_type'];
          qty: number;
          move_date: string;
          note: string | null;
          created_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          equipment_id: string;
          event_id?: string | null;
          move_type: Database['public']['Enums']['equip_move_type'];
          qty: number;
          move_date?: string;
          note?: string | null;
          created_by?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          equipment_id?: string;
          event_id?: string | null;
          move_type?: Database['public']['Enums']['equip_move_type'];
          qty?: number;
          move_date?: string;
          note?: string | null;
          created_by?: string | null;
          created_at?: string;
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
          stock_cost_paise: number;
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
      monthly_pnl: {
        Row: {
          month: string;
          revenue_paise: number;
          event_cost_paise: number;
          overhead_paise: number;
          profit_paise: number;
        };
        Relationships: [];
      };
      cash_book: {
        Row: {
          entry_date: string;
          direction: 'in' | 'out';
          mode: Database['public']['Enums']['pay_mode'];
          amount_paise: number;
          source: 'client_payment' | 'expense' | 'vendor_payment' | 'staff_advance' | 'staff_payout' | 'manual';
          ref_id: string;
          label: string;
          note: string | null;
          account: 'cash' | 'bank';
        };
        Relationships: [];
      };
      stock_balance: {
        Row: {
          item_id: string;
          name_en: string;
          name_gu: string | null;
          kind: Database['public']['Enums']['item_kind'];
          unit: string;
          min_stock: number;
          balance: number;
          low_stock: boolean;
        };
        Relationships: [];
      };
      stock_value: {
        Row: {
          item_id: string;
          name_en: string;
          name_gu: string | null;
          kind: Database['public']['Enums']['item_kind'];
          unit: string;
          balance: number;
          avg_cost_paise: number;
          value_paise: number;
        };
        Relationships: [];
      };
      item_price_history: {
        Row: {
          item_id: string;
          name_en: string;
          unit: string;
          vendor_id: string | null;
          vendor_name: string | null;
          move_date: string;
          qty: number;
          unit_cost_paise: number;
        };
        Relationships: [];
      };
      supervisor_stock_movements: {
        Row: {
          id: string;
          item_id: string;
          event_id: string | null;
          move_type: Database['public']['Enums']['stock_move_type'];
          qty: number;
          move_date: string;
          note: string | null;
          created_at: string;
        };
        Relationships: [];
      };
      equipment_status: {
        Row: {
          equipment_id: string;
          name: string;
          total_qty: number;
          out_now: number;
          lost: number;
          damaged: number;
          available: number;
        };
        Relationships: [];
      };
      event_ingredient_compare: {
        Row: {
          event_id: string;
          item_id: string;
          name_en: string;
          name_gu: string | null;
          unit: string;
          planned_qty: number;
          issued_qty: number;
          wasted_qty: number;
          variance_qty: number;
          issued_cost_paise: number | null;
        };
        Relationships: [];
      };
      event_equipment_out: {
        Row: {
          event_id: string;
          equipment_id: string;
          name: string;
          issued: number;
          returned: number;
          lost: number;
          damaged: number;
          outstanding: number;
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
      save_purchase: {
        Args: { p: Json };
        Returns: string;
      };
      delete_purchase: {
        Args: { p_expense: string };
        Returns: undefined;
      };
      cash_book_opening: {
        Args: { p_date: string };
        Returns: {
          cash_paise: number;
          bank_paise: number;
        }[];
      };
      report_expense_totals: {
        Args: { p_from: string; p_to: string; p_group: string };
        Returns: {
          grp_key: string;
          label: string;
          total_paise: number;
          entries: number;
        }[];
      };
      report_staff_payouts: {
        Args: { p_from: string; p_to: string };
        Returns: {
          staff_id: string;
          name: string;
          earned_paise: number;
          paid_out_paise: number;
          advances_given_paise: number;
          net_due_paise: number;
        }[];
      };
      ping: {
        Args: Record<PropertyKey, never>;
        Returns: string;
      };
      system_stats: {
        Args: Record<PropertyKey, never>;
        Returns: {
          db_size_bytes: number;
          storage_bytes: number;
          storage_files: number;
        }[];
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
export type MonthlyPnl = Database['public']['Views']['monthly_pnl']['Row'];
export type CashEntry = Database['public']['Tables']['cash_entries']['Row'];
export type CashBookRow = Database['public']['Views']['cash_book']['Row'];
export type CashBookOpening = Database['public']['Functions']['cash_book_opening']['Returns'][number];
export type ItemKind = Database['public']['Enums']['item_kind'];
export type StockMoveType = Database['public']['Enums']['stock_move_type'];
export type Item = Database['public']['Tables']['items']['Row'];
export type ItemUnitConversion = Database['public']['Tables']['item_unit_conversions']['Row'];
export type Recipe = Database['public']['Tables']['recipes']['Row'];
export type StockMovement = Database['public']['Tables']['stock_movements']['Row'];
export type StockBalance = Database['public']['Views']['stock_balance']['Row'];
export type StockValue = Database['public']['Views']['stock_value']['Row'];
export type ItemPriceHistory = Database['public']['Views']['item_price_history']['Row'];
export type SupervisorStockMovement = Database['public']['Views']['supervisor_stock_movements']['Row'];
export type EquipMoveType = Database['public']['Enums']['equip_move_type'];
export type Equipment = Database['public']['Tables']['equipment']['Row'];
export type EquipmentMovement = Database['public']['Tables']['equipment_movements']['Row'];
export type EquipmentStatus = Database['public']['Views']['equipment_status']['Row'];
export type EventIngredientCompare = Database['public']['Views']['event_ingredient_compare']['Row'];
export type EventEquipmentOut = Database['public']['Views']['event_equipment_out']['Row'];
export type ExpenseTotalRow = Database['public']['Functions']['report_expense_totals']['Returns'][number];
export type StaffPayoutRow = Database['public']['Functions']['report_staff_payouts']['Returns'][number];
export type CalendarBlock = Database['public']['Tables']['calendar_blocks']['Row'];
