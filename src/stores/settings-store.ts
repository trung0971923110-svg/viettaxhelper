import { create } from 'zustand';
import { ThemeMode } from '../types/common';

interface SettingsState {
  theme: ThemeMode;
  guestMode: boolean;
  setTheme: (theme: ThemeMode) => void;
  setGuestMode: (guestMode: boolean) => void;
}

export const useSettingsStore = create<SettingsState>((set) => ({
  theme: 'light',
  guestMode: false,
  setTheme: (theme) => set({ theme }),
  setGuestMode: (guestMode) => set({ guestMode })
}));
