import { useEWAStore } from '../stores/ewa-store';

export function useEWA() {
  const store = useEWAStore();
  
  return {
    input: store.input,
    result: store.result,
    setInput: store.setInput,
    calculate: store.calculate
  };
}
