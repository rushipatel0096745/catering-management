import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface OrderDraftState {
  draft: Record<string, unknown> | null;
  savedAt: string | null;
  setDraft: (draft: Record<string, unknown>) => void;
  clearDraft: () => void;
}

export const useOrderDraftStore = create<OrderDraftState>()(
  persist(
    (set) => ({
      draft: null,
      savedAt: null,
      setDraft: (draft) => set({ draft, savedAt: new Date().toISOString() }),
      clearDraft: () => set({ draft: null, savedAt: null }),
    }),
    {
      name: 'catering-order-draft',
    },
  ),
);
