import { create } from 'zustand';

export interface CoinPackage {
  package_id: string;
  name: string;
  coins: number;
  price: number;
  display_price: string;
}

export interface TransactionLedgerItem {
  id: number;
  package_id: string;
  coins_added: number;
  amount_usd: number;
  payment_method: string;
  transaction_id: string;
  status: string;
  created_at: string;
}

interface WalletState {
  packages: CoinPackage[];
  transactions: TransactionLedgerItem[];
  
  setPackages: (packages: CoinPackage[]) => void;
  setTransactions: (transactions: TransactionLedgerItem[]) => void;
  addTransaction: (tx: TransactionLedgerItem) => void;
}

export const useWalletStore = create<WalletState>((set) => ({
  packages: [],
  transactions: [],
  
  setPackages: (packages) => set({ packages }),
  
  setTransactions: (transactions) => set({ transactions }),
  
  addTransaction: (tx) => set((state) => ({
    transactions: [tx, ...state.transactions]
  })),
}));
