/**
 * StealthAI — Settings Store
 */

import { create } from 'zustand';

interface SettingsState {
  groqApiKey: string | null;
  selectedModel: 'fast' | 'powerful';
  screenCaptureEnabled: boolean;
  screenCaptureIntervalMs: number;
  setGroqApiKey: (key: string | null) => void;
  setSelectedModel: (model: 'fast' | 'powerful') => void;
  setScreenCaptureEnabled: (enabled: boolean) => void;
}

export const useSettingsStore = create<SettingsState>((set) => ({
  groqApiKey: null,
  selectedModel: 'fast',
  screenCaptureEnabled: false,
  screenCaptureIntervalMs: 10000,
  setGroqApiKey: (groqApiKey) => set({ groqApiKey }),
  setSelectedModel: (selectedModel) => set({ selectedModel }),
  setScreenCaptureEnabled: (screenCaptureEnabled) => set({ screenCaptureEnabled }),
}));
