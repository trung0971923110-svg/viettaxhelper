import { useForecastStore } from '../stores/forecast-store';

export function useForecast() {
  const store = useForecastStore();
  
  return {
    monthlyIncomes: store.monthlyIncomes,
    result: store.result,
    updateIncome: store.updateIncome,
    calculate: store.calculate
  };
}
