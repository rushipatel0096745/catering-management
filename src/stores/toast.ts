import { create } from 'zustand';

export type ToastVariant = 'success' | 'error';

export interface ToastItem {
  id: string;
  title: string;
  variant: ToastVariant;
}

interface ToastState {
  toasts: ToastItem[];
  show: (title: string, variant: ToastVariant) => void;
  success: (title: string) => void;
  error: (title: string) => void;
  dismiss: (id: string) => void;
}

export const useToastStore = create<ToastState>((set) => ({
  toasts: [],
  show: (title, variant) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    set((state) => ({
      toasts: [...state.toasts, { id, title, variant }],
    }));
    setTimeout(() => {
      set((state) => ({
        toasts: state.toasts.filter((t) => t.id !== id),
      }));
    }, 4000);
  },
  success: (title) => useToastStore.getState().show(title, 'success'),
  error: (title) => useToastStore.getState().show(title, 'error'),
  dismiss: (id) =>
    set((state) => ({
      toasts: state.toasts.filter((t) => t.id !== id),
    })),
}));
