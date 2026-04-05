/**
 * StealthAI — System Tray
 *
 * Creates a system tray icon with status indicator and context menu.
 */

import { Tray, Menu, BrowserWindow, nativeImage, app } from 'electron';
import { toggleInteraction } from './overlay';
import { IPC_CHANNELS } from '../shared/types';

export function createTray(win: BrowserWindow): Tray {
  // Create a simple 16x16 tray icon (green circle for active)
  const icon = nativeImage.createFromBuffer(
    createTrayIconBuffer(),
    { width: 16, height: 16, scaleFactor: 1.0 }
  );

  const tray = new Tray(icon);
  tray.setToolTip('StealthAI — Invisible Meeting Assistant');

  const contextMenu = Menu.buildFromTemplate([
    {
      label: 'Show / Hide Overlay',
      click: () => {
        if (win.isVisible()) {
          win.hide();
        } else {
          win.show();
        }
      },
    },
    {
      label: 'Toggle Interaction Mode',
      click: () => toggleInteraction(win),
    },
    { type: 'separator' },
    {
      label: 'Settings',
      click: () => {
        win.show();
        win.webContents.send(IPC_CHANNELS.HOTKEY_TRIGGERED, 'open-settings');
      },
    },
    { type: 'separator' },
    {
      label: 'Quit StealthAI',
      click: () => {
        app.quit();
      },
    },
  ]);

  tray.setContextMenu(contextMenu);

  // Left-click toggles visibility
  tray.on('click', () => {
    if (win.isVisible()) {
      win.hide();
    } else {
      win.show();
    }
  });

  console.log('[Tray] System tray created.');
  return tray;
}

/**
 * Creates a simple 16x16 green circle PNG buffer for the tray icon.
 * This avoids requiring an external icon file for development.
 */
function createTrayIconBuffer(): Buffer {
  // Minimal 16x16 RGBA bitmap — green circle on transparent background
  const size = 16;
  const data = Buffer.alloc(size * size * 4, 0);

  const cx = size / 2;
  const cy = size / 2;
  const r = 6;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = x - cx;
      const dy = y - cy;
      const dist = Math.sqrt(dx * dx + dy * dy);

      if (dist <= r) {
        const i = (y * size + x) * 4;
        data[i] = 16;     // R
        data[i + 1] = 185; // G
        data[i + 2] = 129; // B (emerald green)
        data[i + 3] = 255; // A
      }
    }
  }

  return data;
}
