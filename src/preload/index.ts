/**
 * StealthAI — Preload Script
 *
 * Secure bridge: only whitelisted IPC. No Node APIs exposed to the renderer.
 */

import { contextBridge, ipcRenderer } from 'electron';
import { IPC_CHANNELS } from '../shared/types';

contextBridge.exposeInMainWorld('stealthAPI', {
  saveApiKey: (key: string) => ipcRenderer.invoke(IPC_CHANNELS.SAVE_API_KEY, key),

  getApiKey: () => ipcRenderer.invoke(IPC_CHANNELS.GET_API_KEY),

  saveSetting: (key: string, value: unknown) =>
    ipcRenderer.invoke(IPC_CHANNELS.SAVE_SETTING, key, value),

  getSetting: (key: string) => ipcRenderer.invoke(IPC_CHANNELS.GET_SETTING, key),

  captureScreen: () => ipcRenderer.invoke(IPC_CHANNELS.CAPTURE_SCREEN),

  capturePrimaryScreen: () => ipcRenderer.invoke(IPC_CHANNELS.CAPTURE_PRIMARY_SCREEN),

  regionCaptureBegin: () => ipcRenderer.invoke(IPC_CHANNELS.REGION_CAPTURE_BEGIN),

  regionCaptureEnd: () => ipcRenderer.invoke(IPC_CHANNELS.REGION_CAPTURE_END),

  onOverlayModeChanged: (callback: (mode: string) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, mode: string) => callback(mode);
    ipcRenderer.on(IPC_CHANNELS.OVERLAY_MODE_CHANGED, handler);
    return () => ipcRenderer.removeListener(IPC_CHANNELS.OVERLAY_MODE_CHANGED, handler);
  },

  onAudioChunk: (callback: (chunk: ArrayBuffer) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, chunk: ArrayBuffer) => callback(chunk);
    ipcRenderer.on(IPC_CHANNELS.AUDIO_CHUNK, handler);
    return () => ipcRenderer.removeListener(IPC_CHANNELS.AUDIO_CHUNK, handler);
  },

  onHotkeyTriggered: (callback: (action: string) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, action: string) => callback(action);
    ipcRenderer.on(IPC_CHANNELS.HOTKEY_TRIGGERED, handler);
    return () => ipcRenderer.removeListener(IPC_CHANNELS.HOTKEY_TRIGGERED, handler);
  },

  onScreenCapture: (callback: (data: unknown) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, data: unknown) => callback(data);
    ipcRenderer.on(IPC_CHANNELS.SCREEN_CAPTURE, handler);
    return () => ipcRenderer.removeListener(IPC_CHANNELS.SCREEN_CAPTURE, handler);
  },
});

declare global {
  interface Window {
    stealthAPI: {
      saveApiKey: (key: string) => Promise<{ success: boolean; encrypted: boolean }>;
      getApiKey: () => Promise<string | null>;
      saveSetting: (key: string, value: unknown) => Promise<boolean>;
      getSetting: (key: string) => Promise<unknown>;
      captureScreen: () => Promise<{
        base64?: string;
        sourceWindow?: string;
        timestamp?: number;
        width?: number;
        height?: number;
        error?: string;
      }>;
      capturePrimaryScreen: () => Promise<{
        base64?: string;
        sourceWindow?: string;
        timestamp?: number;
        width?: number;
        height?: number;
        error?: string;
      }>;
      regionCaptureBegin: () => Promise<
        | { width: number; height: number; x: number; y: number }
        | { error: string }
      >;
      regionCaptureEnd: () => Promise<void>;
      onOverlayModeChanged: (callback: (mode: string) => void) => () => void;
      onAudioChunk: (callback: (chunk: ArrayBuffer) => void) => () => void;
      onHotkeyTriggered: (callback: (action: string) => void) => () => void;
      onScreenCapture: (callback: (data: unknown) => void) => () => void;
    };
  }
}
