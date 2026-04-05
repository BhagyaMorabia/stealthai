/**
 * StealthAI — Main Process Entry
 *
 * Creates the invisible overlay window and wires up all main-process subsystems.
 * The native addon for WDA_EXCLUDEFROMCAPTURE is loaded and applied IMMEDIATELY
 * after window creation — this is the product's core promise.
 */

import { app, BrowserWindow, screen } from 'electron';
import { join } from 'path';
import { platform, release } from 'os';
import { setupOverlay, applyExclusion } from './overlay';
import { registerHotkeys, unregisterHotkeys } from './hotkeys';
import { setupIpcHandlers } from './ipc-handlers';
import { createTray } from './tray';
import { setupAudioCapture, teardownAudioCapture } from './audio-capture';
import { startPeriodicCapture } from './screen-capture';
import { UI_CONFIG } from '../shared/constants';

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
    }
  });
}

let mainWindow: BrowserWindow | null = null;

function checkWindowsVersion(): boolean {
  if (platform() !== 'win32') return false;

  const rel = release();
  const parts = rel.split('.');
  const build = parseInt(parts[2] || '0', 10);

  if (build < UI_CONFIG.MIN_WINDOWS_BUILD) {
    console.warn(
      `[StealthAI] Windows build ${build} detected. ` +
        `WDA_EXCLUDEFROMCAPTURE requires build ${UI_CONFIG.MIN_WINDOWS_BUILD}+. ` +
        `Overlay may be visible in screen captures.`
    );
    return false;
  }

  console.log(`[StealthAI] Windows build ${build} — capture exclusion supported.`);
  return true;
}

function createWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: UI_CONFIG.DEFAULT_WIDTH,
    height: UI_CONFIG.DEFAULT_HEIGHT,
    transparent: true,
    frame: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: true,
    hasShadow: false,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  win.setAlwaysOnTop(true, 'screen-saver');
  win.setIgnoreMouseEvents(true, { forward: true });

  const primaryDisplay = screen.getPrimaryDisplay();
  const { width: screenW } = primaryDisplay.workAreaSize;
  win.setPosition(screenW - UI_CONFIG.DEFAULT_WIDTH - 20, 60);

  if (process.env.ELECTRON_RENDERER_URL) {
    win.loadURL(process.env.ELECTRON_RENDERER_URL);
  } else {
    win.loadFile(join(__dirname, '../renderer/index.html'));
  }

  return win;
}

app.whenReady().then(() => {
  const supported = checkWindowsVersion();

  mainWindow = createWindow();

  if (supported) {
    const success = applyExclusion(mainWindow);
    if (success) {
      console.log('[StealthAI] ✓ Overlay is now INVISIBLE to screen capture.');
    } else {
      console.error('[StealthAI] ✗ FAILED to apply capture exclusion! Overlay may be visible.');
    }
  }

  setupOverlay(mainWindow);
  registerHotkeys(mainWindow);
  setupIpcHandlers(mainWindow);
  createTray(mainWindow);
  setupAudioCapture(mainWindow);
  startPeriodicCapture(mainWindow);

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
});

app.on('window-all-closed', () => {
  unregisterHotkeys();
  app.quit();
});

app.on('will-quit', () => {
  unregisterHotkeys();
  teardownAudioCapture();
});
