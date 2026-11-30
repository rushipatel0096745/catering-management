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
    };
    Views: {
      staff_public: {
        Row: {
          id: string;
          name: string;
          staff_type: string | null;
          active: boolean;
        };
        Relationships: [];
      };
    };
    Functions: {
      current_app_role: {
        Args: Record<PropertyKey, never>;
        Returns: Database['public']['Enums']['app_role'] | null;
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
