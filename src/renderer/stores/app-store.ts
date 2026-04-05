/**
 * StealthAI — Zustand App Store
 */

import { create } from 'zustand';
import type { AppStatus, OverlayMode } from '../../shared/types';

interface AppState {
  status: AppStatus;
  overlayMode: OverlayMode;
  apiKeySet: boolean;
  setStatus: (status: AppStatus) => void;
  setOverlayMode: (mode: OverlayMode) => void;
  setApiKeySet: (set: boolean) => void;
}

export const useAppStore = create<AppState>((set) => ({
  status: 'idle',
  overlayMode: 'click-through',
  apiKeySet: false,
  setStatus: (status) => set({ status }),
  setOverlayMode: (overlayMode) => set({ overlayMode }),
  setApiKeySet: (apiKeySet) => set({ apiKeySet }),
}));
