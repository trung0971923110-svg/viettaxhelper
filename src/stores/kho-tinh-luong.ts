import { create } from 'zustand';
import { SalaryInput, SalaryResult } from '../types/tien-luong';
import { calculateSalary } from '../lib/tinh-thue/dong-co-tinh-thue';

interface SalaryState {
  input: SalaryInput;
  result: SalaryResult | null;
  setInput: (input: Partial<SalaryInput>) => void;
  calculate: () => void;
}

export const useSalaryStore = create<SalaryState>((set, get) => ({
  input: {
    amount: 10000000,
    direction: 'gross-to-net',
    region: 'I',
    dependents: 0,
    period: 'H1_2026'
  },
  result: null,
  setInput: (newInput) => set((state) => ({ input: { ...state.input, ...newInput } })),
  calculate: () => {
    const { input } = get();
    const result = calculateSalary(input);
    set({ result });
  }
}));
