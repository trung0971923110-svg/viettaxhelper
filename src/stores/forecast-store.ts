import { create } from 'zustand';
import { MonthlyIncome, AnnualForecastResult } from '../types/forecast';
import { calculateAnnualForecast } from '../lib/forecast/annual-forecast';

interface ForecastState {
  monthlyIncomes: MonthlyIncome[];
  result: AnnualForecastResult | null;
  updateIncome: (month: number, data: Partial<MonthlyIncome>) => void;
  calculate: (region: any, dependents: number, period: any) => void;
}

export const useForecastStore = create<ForecastState>((set, get) => ({
  monthlyIncomes: Array.from({ length: 12 }).map((_, i) => ({
    month: i + 1,
    baseSalary: 0,
    bonus: 0,
    otExempt: 0,
    otTaxable: 0,
    otherIncome: 0
  })),
  result: null,
  updateIncome: (month, data) => set((state) => ({
    monthlyIncomes: state.monthlyIncomes.map(m => m.month === month ? { ...m, ...data } : m)
  })),
  calculate: (region, dependents, period) => {
    const { monthlyIncomes } = get();
    const result = calculateAnnualForecast(monthlyIncomes, region, dependents, period);
    set({ result });
  }
}));
