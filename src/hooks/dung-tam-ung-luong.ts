import { useEWAStore } from '../stores/kho-tam-ung-luong';

export function useEWA() {
  const store = useEWAStore();
  
  return {
    input: store.input,
    result: store.result,
    setInput: store.setInput,
    calculate: store.calculate
  };
}
