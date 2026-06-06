import { create } from 'zustand';

export interface UserProfile {
  id: number;
  email: string | null;
  phone_number: string | null;
  display_name: string;
  avatar: string;
  coins: number;
  is_admin: boolean;
}

interface AuthState {
  token: string | null;
  user: UserProfile | null;
  signIn: (token: string, user: UserProfile) => void;
  signOut: () => void;
  updateUserCoins: (coins: number) => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  token: null,
  user: null,
  
  signIn: (token, user) => set({ token, user }),
  
  signOut: () => set({ token: null, user: null }),
  
  updateUserCoins: (coins) => set((state) => ({
    user: state.user ? { ...state.user, coins } : null
  })),
}));
