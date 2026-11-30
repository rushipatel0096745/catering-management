import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { ExpensePayMode } from '@/types/database';

export type Language = 'en' | 'gu' | 'hi';

interface ExpensePrefs {
  lastExpenseCategoryId: string | null;
  lastExpenseMode: ExpensePayMode;
  lastExpenseEventId: string | null;
}

interface UiState extends ExpensePrefs {
  sidebarCollapsed: boolean;
  language: Language;
  setSidebarCollapsed: (collapsed: boolean) => void;
  toggleSidebar: () => void;
  setLanguage: (language: Language) => void;
  setLastExpensePrefs: (prefs: Partial<ExpensePrefs>) => void;
}

export const useUiStore = create<UiState>()(
  persist(
    (set) => ({
      sidebarCollapsed: false,
      language: 'en',
      lastExpenseCategoryId: null,
      lastExpenseMode: 'cash',
      lastExpenseEventId: null,
      setSidebarCollapsed: (sidebarCollapsed) => set({ sidebarCollapsed }),
      toggleSidebar: () =>
        set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
      setLanguage: (language) => set({ language }),
      setLastExpensePrefs: (prefs) => set(prefs),
    }),
    {
      name: 'catering-ui-preferences',
      partialize: (state) => ({
        sidebarCollapsed: state.sidebarCollapsed,
        language: state.language,
        lastExpenseCategoryId: state.lastExpenseCategoryId,
        lastExpenseMode: state.lastExpenseMode,
        lastExpenseEventId: state.lastExpenseEventId,
      }),
    },
  ),
);
