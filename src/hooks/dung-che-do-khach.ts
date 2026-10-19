import { useSettingsStore } from '../stores/kho-cai-dat';

export function useGuestMode() {
  const { guestMode, setGuestMode } = useSettingsStore();
  
  return {
    isGuest: guestMode,
    setGuestMode,
    toggleGuestMode: () => setGuestMode(!guestMode)
  };
}
