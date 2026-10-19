import { useForecastStore } from '../stores/kho-du-bao-thue';

export function useForecast() {
  const store = useForecastStore();
  
  return {
    monthlyIncomes: store.monthlyIncomes,
    result: store.result,
    updateIncome: store.updateIncome,
    calculate: store.calculate
  };
}
