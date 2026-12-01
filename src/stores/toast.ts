import { create } from 'zustand';

export type ToastVariant = 'success' | 'error';

export interface ToastAction {
  label: string;
  to: string;
}

export interface ToastItem {
  id: string;
  title: string;
  variant: ToastVariant;
  action?: ToastAction;
}

interface ToastState {
  toasts: ToastItem[];
  show: (title: string, variant: ToastVariant, action?: ToastAction) => void;
  success: (title: string, action?: ToastAction) => void;
  error: (title: string) => void;
  dismiss: (id: string) => void;
}

export const useToastStore = create<ToastState>((set) => ({
  toasts: [],
  show: (title, variant, action) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    set((state) => ({
      toasts: [...state.toasts, { id, title, variant, action }],
    }));
    setTimeout(() => {
      set((state) => ({
        toasts: state.toasts.filter((t) => t.id !== id),
      }));
    }, 4500);
  },
  success: (title, action) => useToastStore.getState().show(title, 'success', action),
  error: (title) => useToastStore.getState().show(title, 'error'),
  dismiss: (id) =>
    set((state) => ({
      toasts: state.toasts.filter((t) => t.id !== id),
    })),
}));
