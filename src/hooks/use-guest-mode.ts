import { useSettingsStore } from '../stores/settings-store';

export function useGuestMode() {
  const { guestMode, setGuestMode } = useSettingsStore();
  
  return {
    isGuest: guestMode,
    setGuestMode,
    toggleGuestMode: () => setGuestMode(!guestMode)
  };
}
