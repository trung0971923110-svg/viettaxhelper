import { useSalaryStore } from '../stores/kho-tinh-luong';

export function useTaxCalculator() {
  const store = useSalaryStore();
  
  return {
    input: store.input,
    result: store.result,
    setInput: store.setInput,
    calculate: store.calculate
  };
}
