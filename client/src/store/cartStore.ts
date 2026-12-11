import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface CartItem {
  key: string; // `${variantId}:${eggless}:${messageOnCake || ''}`
  productId: string;
  productSlug: string;
  productName: string;
  imageUrl: string;
  variantId: string;
  variantLabel: string;
  weightKg: number | null;
  unitPrice: number;
  eggless: boolean;
  egglessSurcharge: number;
  quantity: number;
  messageOnCake?: string;
}

interface CartState {
  branchId: string;
  items: CartItem[];
  setBranchId: (branchId: string) => void;
  addItem: (item: Omit<CartItem, 'key'>) => void;
  updateQuantity: (key: string, quantity: number) => void;
  removeItem: (key: string) => void;
  clearCart: () => void;
}

export function buildCartKey(variantId: string, eggless: boolean, messageOnCake?: string): string {
  return `${variantId}:${eggless ? 'eggless' : 'std'}:${(messageOnCake || '').trim()}`;
}

export const useCartStore = create<CartState>()(
  persist(
    (set) => ({
      branchId: '',
      items: [],
      setBranchId: (branchId) => set({ branchId }),
      addItem: (incoming) =>
        set((state) => {
          const key = buildCartKey(incoming.variantId, incoming.eggless, incoming.messageOnCake);
          const idx = state.items.findIndex((i) => i.key === key);
          if (idx >= 0) {
            const next = [...state.items];
            next[idx] = {
              ...next[idx],
              quantity: Math.min(50, next[idx].quantity + incoming.quantity)
            };
            return { items: next };
          }
          return { items: [...state.items, { ...incoming, key }] };
        }),
      updateQuantity: (key, quantity) =>
        set((state) => {
          if (quantity <= 0) {
            return { items: state.items.filter((i) => i.key !== key) };
          }
          return {
            items: state.items.map((i) =>
              i.key === key ? { ...i, quantity: Math.min(50, quantity) } : i
            )
          };
        }),
      removeItem: (key) =>
        set((state) => ({
          items: state.items.filter((i) => i.key !== key)
        })),
      clearCart: () => set({ items: [] })
    }),
    {
      name: 'bakery-cart-v1'
    }
  )
);
