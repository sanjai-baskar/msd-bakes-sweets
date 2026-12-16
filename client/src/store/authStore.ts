import { create } from 'zustand';

export interface UserAddress {
  id?: string;
  label?: string;
  line1: string;
  line2?: string;
  city: string;
  pincode: string;
  landmark?: string;
}

export interface AuthUser {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  role: 'customer' | 'staff' | 'admin';
  branchId?: string;
  mustChangePassword?: boolean;
  addresses?: UserAddress[];
}

interface AuthState {
  accessToken: string | null;
  user: AuthUser | null;
  initialized: boolean;
  setSession: (accessToken: string, user: AuthUser) => void;
  clearSession: () => void;
  setInitialized: (val: boolean) => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  accessToken: null,
  user: null,
  initialized: false,
  setSession: (accessToken, user) => set({ accessToken, user, initialized: true }),
  clearSession: () => set({ accessToken: null, user: null, initialized: true }),
  setInitialized: (initialized) => set({ initialized })
}));
