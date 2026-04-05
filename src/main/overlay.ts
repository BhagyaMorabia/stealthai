/**
 * StealthAI — Overlay Manager
 *
 * Handles the native WDA_EXCLUDEFROMCAPTURE flag and interaction mode toggling.
 * The native addon is loaded here and called to make the window invisible
 * to all screen capture tools.
 */

import { BrowserWindow, screen } from 'electron';
import { IPC_CHANNELS } from '../shared/types';
import { UI_CONFIG } from '../shared/constants';
import { getOverlayAddonPath } from './native-addon';

// Load the native addon
let nativeOverlay: {
  excludeFromCapture: (hwnd: Buffer) => boolean;
  removeExclusion: (hwnd: Buffer) => boolean;
  checkSupport: () => boolean;
} | null = null;

try {
  nativeOverlay = require(getOverlayAddonPath());
  console.log('[Overlay] Native addon loaded successfully.');
} catch (err) {
  console.error('[Overlay] Failed to load native addon:', err);
  console.error('[Overlay] The overlay will NOT be hidden from screen capture!');
  console.error('[Overlay] Run: cd native && npx node-gyp rebuild');
}

let interactionTimeout: ReturnType<typeof setTimeout> | null = null;
let isInteractive = false;

/**
 * Apply the WDA_EXCLUDEFROMCAPTURE flag to the window.
 * Returns true on success.
 */
export function applyExclusion(win: BrowserWindow): boolean {
  if (!nativeOverlay) {
    console.warn('[Overlay] Native addon not available — cannot apply exclusion.');
    return false;
  }

  if (!nativeOverlay.checkSupport()) {
    console.warn('[Overlay] Windows version does not support WDA_EXCLUDEFROMCAPTURE.');
    return false;
  }

  try {
    const hwnd = win.getNativeWindowHandle();
    const success = nativeOverlay.excludeFromCapture(hwnd);
    return success;
  } catch (err) {
    console.error('[Overlay] Error applying capture exclusion:', err);
    return false;
  }
}

/**
 * Set up event listeners to re-apply the exclusion flag when the window
 * is restored or shown (the HWND can change in some edge cases).
 */
export function setupOverlay(win: BrowserWindow): void {
  const reapply = () => {
    const success = applyExclusion(win);
    if (success) {
      console.log('[Overlay] Re-applied capture exclusion after window event.');
    }
  };

  win.on('restore', reapply);
  win.on('show', reapply);
  win.on('maximize', reapply);

  const onDisplayAdded = () => reapply();
  const onDisplayRemoved = () => reapply();
  screen.on('display-added', onDisplayAdded);
  screen.on('display-removed', onDisplayRemoved);

  win.once('closed', () => {
    screen.off('display-added', onDisplayAdded);
    screen.off('display-removed', onDisplayRemoved);
  });
}

/**
 * Toggle between click-through (stealth) and interactive (user can click) modes.
 */
export function toggleInteraction(win: BrowserWindow, forceState?: boolean): void {
  isInteractive = forceState !== undefined ? forceState : !isInteractive;

  if (isInteractive) {
    // Interactive mode — user can click and type in the overlay
    win.setIgnoreMouseEvents(false);

    // Auto-exit after timeout
    if (interactionTimeout) clearTimeout(interactionTimeout);
    interactionTimeout = setTimeout(() => {
      toggleInteraction(win, false);
    }, UI_CONFIG.INTERACTION_TIMEOUT_MS);
  } else {
    // Click-through mode — mouse events pass to the app below
    win.setIgnoreMouseEvents(true, { forward: true });

    if (interactionTimeout) {
      clearTimeout(interactionTimeout);
      interactionTimeout = null;
    }
  }

  // Notify the renderer so it can show a visual indicator
  win.webContents.send(IPC_CHANNELS.OVERLAY_MODE_CHANGED, isInteractive ? 'interactive' : 'click-through');
}

export function getIsInteractive(): boolean {
  return isInteractive;
}
