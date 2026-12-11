import { create } from 'zustand';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  text: string;
}

interface UiState {
  cartDrawerOpen: boolean;
  mobileNavOpen: boolean;
  toasts: ToastMessage[];
  setCartDrawerOpen: (open: boolean) => void;
  setMobileNavOpen: (open: boolean) => void;
  addToast: (type: ToastMessage['type'], text: string) => void;
  dismissToast: (id: string) => void;
}

export const useUiStore = create<UiState>((set) => ({
  cartDrawerOpen: false,
  mobileNavOpen: false,
  toasts: [],
  setCartDrawerOpen: (cartDrawerOpen) => set({ cartDrawerOpen }),
  setMobileNavOpen: (mobileNavOpen) => set({ mobileNavOpen }),
  addToast: (type, text) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    set((state) => ({ toasts: [...state.toasts, { id, type, text }] }));
    setTimeout(() => {
      set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) }));
    }, 4500);
  },
  dismissToast: (id) => set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) }))
}));
