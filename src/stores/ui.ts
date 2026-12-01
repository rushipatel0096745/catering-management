import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { ExpensePayMode } from '@/types/database';

export type Language = 'en' | 'gu' | 'hi';
export type CalendarViewMode = 'month' | 'week' | 'agenda';
export type WeekStartDay = 0 | 1; // 0 = Sunday, 1 = Monday

interface ExpensePrefs {
  lastExpenseCategoryId: string | null;
  lastExpenseMode: ExpensePayMode;
  lastExpenseEventId: string | null;
}

interface UiState extends ExpensePrefs {
  sidebarCollapsed: boolean;
  language: Language;
  calendarView: CalendarViewMode | null;
  calendarWeekStart: WeekStartDay;
  setSidebarCollapsed: (collapsed: boolean) => void;
  toggleSidebar: () => void;
  setLanguage: (language: Language) => void;
  setCalendarView: (view: CalendarViewMode) => void;
  setCalendarWeekStart: (weekStart: WeekStartDay) => void;
  setLastExpensePrefs: (prefs: Partial<ExpensePrefs>) => void;
}

export const useUiStore = create<UiState>()(
  persist(
    (set) => ({
      sidebarCollapsed: false,
      language: 'en',
      calendarView: null,
      calendarWeekStart: 0,
      lastExpenseCategoryId: null,
      lastExpenseMode: 'cash',
      lastExpenseEventId: null,
      setSidebarCollapsed: (sidebarCollapsed) => set({ sidebarCollapsed }),
      toggleSidebar: () =>
        set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
      setLanguage: (language) => set({ language }),
      setCalendarView: (calendarView) => set({ calendarView }),
      setCalendarWeekStart: (calendarWeekStart) => set({ calendarWeekStart }),
      setLastExpensePrefs: (prefs) => set(prefs),
    }),
    {
      name: 'catering-ui-preferences',
      partialize: (state) => ({
        sidebarCollapsed: state.sidebarCollapsed,
        language: state.language,
        calendarView: state.calendarView,
        calendarWeekStart: state.calendarWeekStart,
        lastExpenseCategoryId: state.lastExpenseCategoryId,
        lastExpenseMode: state.lastExpenseMode,
        lastExpenseEventId: state.lastExpenseEventId,
      }),
    },
  ),
);
