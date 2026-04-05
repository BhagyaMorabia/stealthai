/**
 * StealthAI — Global Hotkeys
 *
 * Registers system-wide keyboard shortcuts using Electron's globalShortcut.
 * These work even when other apps (Zoom, Meet, etc.) have focus.
 */

import { globalShortcut, BrowserWindow } from 'electron';
import { toggleInteraction } from './overlay';
import { HOTKEYS } from '../shared/constants';
import { IPC_CHANNELS } from '../shared/types';

let registeredWindow: BrowserWindow | null = null;

export function registerHotkeys(win: BrowserWindow): void {
  registeredWindow = win;

  // Ctrl+Space — Toggle interaction mode (click-through ↔ interactive)
  globalShortcut.register(HOTKEYS.TOGGLE_INTERACTION, () => {
    if (!registeredWindow || registeredWindow.isDestroyed()) return;
    toggleInteraction(registeredWindow);
  });

  // Ctrl+Shift+S — Screenshot region capture
  globalShortcut.register(HOTKEYS.SCREENSHOT_REGION, () => {
    if (!registeredWindow || registeredWindow.isDestroyed()) return;
    registeredWindow.webContents.send(IPC_CHANNELS.HOTKEY_TRIGGERED, 'screenshot-region');
  });

  // Ctrl+Shift+A — Push-to-talk voice question
  globalShortcut.register(HOTKEYS.PUSH_TO_TALK, () => {
    if (!registeredWindow || registeredWindow.isDestroyed()) return;
    registeredWindow.webContents.send(IPC_CHANNELS.HOTKEY_TRIGGERED, 'push-to-talk');
  });

  // Ctrl+. — Clear context / fresh start
  globalShortcut.register(HOTKEYS.CLEAR_CONTEXT, () => {
    if (!registeredWindow || registeredWindow.isDestroyed()) return;
    registeredWindow.webContents.send(IPC_CHANNELS.HOTKEY_TRIGGERED, 'clear-context');
  });

  // Ctrl+Shift+H — Toggle overlay visibility entirely
  globalShortcut.register(HOTKEYS.TOGGLE_VISIBILITY, () => {
    if (!registeredWindow || registeredWindow.isDestroyed()) return;
    if (registeredWindow.isVisible()) {
      registeredWindow.hide();
    } else {
      registeredWindow.show();
    }
  });

  console.log('[Hotkeys] Registered all global shortcuts.');
}

export function unregisterHotkeys(): void {
  globalShortcut.unregisterAll();
  registeredWindow = null;
  console.log('[Hotkeys] Unregistered all global shortcuts.');
}
