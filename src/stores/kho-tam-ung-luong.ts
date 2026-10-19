import { create } from 'zustand';
import { EWAInput, EWAResult } from '../types/tam-ung-luong';
import { calculateAdvanceLimit } from '../lib/tam-ung-luong/han-muc-tam-ung';

interface EWAState {
  input: EWAInput;
  result: EWAResult | null;
  setInput: (input: Partial<EWAInput>) => void;
  calculate: () => void;
}

export const useEWAStore = create<EWAState>((set, get) => ({
  input: {
    monthlySalary: 10000000,
    payPeriodStart: new Date().toISOString(),
    payPeriodEnd: new Date().toISOString(),
    currentDate: new Date().toISOString(),
    workdaysWorked: 10,
    totalWorkdaysInPeriod: 22,
    previousAdvances: 0
  },
  result: null,
  setInput: (newInput) => set((state) => ({ input: { ...state.input, ...newInput } })),
  calculate: () => {
    const { input } = get();
    const result = calculateAdvanceLimit(input);
    set({ result });
  }
}));
