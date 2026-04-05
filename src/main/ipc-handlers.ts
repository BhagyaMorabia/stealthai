/**
 * StealthAI — IPC Handlers
 *
 * Secure bridge between main and renderer processes.
 * Sensitive values use safeStorage; generic settings are size- and shape-validated.
 */

import { randomUUID } from 'crypto';
import { ipcMain, BrowserWindow, safeStorage, desktopCapturer, screen } from 'electron';
import Store from 'electron-store';
import { IPC_CHANNELS, type ContentMemoryItem } from '../shared/types';
import { SCREEN_CONFIG, STORE_KEYS } from '../shared/constants';
import { getIsInteractive } from './overlay';

const store = new Store();

const SETTING_KEY_MAX = 128;
const SETTING_VALUE_MAX_BYTES = 512 * 1024;
const MEMORY_MAX_ITEMS = 50;
const MEMORY_TITLE_MAX = 200;
const MEMORY_CONTENT_MAX = 50_000;

let regionCaptureSavedBounds: Electron.Rectangle | null = null;

function assertValidSettingKey(key: string): void {
  if (!key || typeof key !== 'string' || key.length > SETTING_KEY_MAX) {
    throw new Error('Invalid setting key');
  }
  if (!/^[a-zA-Z0-9_.-]+$/.test(key)) {
    throw new Error('Invalid setting key characters');
  }
  if (key.toLowerCase().includes('api_key')) {
    throw new Error('Reserved key');
  }
}

function valueByteLength(value: unknown): number {
  if (typeof value === 'string') return Buffer.byteLength(value, 'utf8');
  try {
    return Buffer.byteLength(JSON.stringify(value), 'utf8');
  } catch {
    return SETTING_VALUE_MAX_BYTES + 1;
  }
}

const MEMORY_TYPES = new Set(['resume', 'document', 'brief', 'custom']);

function sanitizeOneLine(input: string, max: number): string {
  return input.replace(/\0/g, '').replace(/[\r\n]/g, ' ').slice(0, max).trim();
}

function validateContentMemory(value: unknown): ContentMemoryItem[] {
  if (!Array.isArray(value)) {
    throw new Error('content_memory must be an array');
  }
  if (value.length > MEMORY_MAX_ITEMS) {
    throw new Error(`Too many items (max ${MEMORY_MAX_ITEMS})`);
  }
  const out: ContentMemoryItem[] = [];
  const seen = new Set<string>();

  for (const raw of value) {
    if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) continue;
    const o = raw as Record<string, unknown>;
    let id = sanitizeOneLine(String(o.id ?? ''), 64);
    if (!id) id = randomUUID();
    if (seen.has(id)) continue;
    seen.add(id);

    const typeRaw = String(o.type ?? 'custom');
    const type = MEMORY_TYPES.has(typeRaw) ? (typeRaw as ContentMemoryItem['type']) : 'custom';
    const title = sanitizeOneLine(String(o.title ?? 'Untitled'), MEMORY_TITLE_MAX);
    const content = String(o.content ?? '')
      .replace(/\0/g, '')
      .slice(0, MEMORY_CONTENT_MAX);
    const createdAt =
      typeof o.createdAt === 'number' && Number.isFinite(o.createdAt)
        ? o.createdAt
        : Date.now();

    out.push({ id, title, content, type, createdAt });
  }

  return out;
}

export function setupIpcHandlers(win: BrowserWindow): void {
  // ── API Key Management (Encrypted via safeStorage) ──────────

  ipcMain.handle(IPC_CHANNELS.SAVE_API_KEY, async (_event, key: string) => {
    if (!key || typeof key !== 'string') {
      throw new Error('Invalid API key');
    }
    const trimmed = key.trim();
    if (trimmed.length > 256 || !trimmed.startsWith('gsk_')) {
      throw new Error('Invalid API key format');
    }

    if (safeStorage.isEncryptionAvailable()) {
      const encrypted = safeStorage.encryptString(trimmed);
      store.set('groq_api_key_encrypted', encrypted.toString('base64'));
      store.delete('groq_api_key');
      return { success: true, encrypted: true };
    }

    console.warn('[IPC] safeStorage not available — storing API key in plaintext!');
    store.set('groq_api_key', trimmed);
    return { success: true, encrypted: false };
  });

  ipcMain.handle(IPC_CHANNELS.GET_API_KEY, async () => {
    const encryptedB64 = store.get('groq_api_key_encrypted') as string | undefined;
    if (encryptedB64 && safeStorage.isEncryptionAvailable()) {
      try {
        const encrypted = Buffer.from(encryptedB64, 'base64');
        return safeStorage.decryptString(encrypted);
      } catch {
        console.error('[IPC] Failed to decrypt API key.');
        return null;
      }
    }

    return (store.get('groq_api_key') as string) || null;
  });

  // ── Generic Settings ────────────────────────────────────────

  ipcMain.handle(IPC_CHANNELS.SAVE_SETTING, async (_event, key: string, value: unknown) => {
    assertValidSettingKey(key);

    let toStore = value;
    if (key === STORE_KEYS.CONTENT_MEMORY) {
      toStore = validateContentMemory(value);
    } else if (valueByteLength(value) > SETTING_VALUE_MAX_BYTES) {
      throw new Error('Setting value too large');
    }

    store.set(key, toStore);
    return true;
  });

  ipcMain.handle(IPC_CHANNELS.GET_SETTING, async (_event, key: string) => {
    assertValidSettingKey(key);
    return store.get(key) ?? null;
  });

  // ── Screen Capture ──────────────────────────────────────────

  ipcMain.handle(IPC_CHANNELS.CAPTURE_SCREEN, async () => {
    try {
      const windowSources = await desktopCapturer.getSources({
        types: ['window'],
        thumbnailSize: { width: 1920, height: 1080 },
        fetchWindowIcons: false,
      });

      let source = windowSources.find(s =>
        SCREEN_CONFIG.MEETING_WINDOW_KEYWORDS.some(keyword =>
          s.name.toLowerCase().includes(keyword.toLowerCase())
        )
      );

      if (!source) {
        const screenSources = await desktopCapturer.getSources({
          types: ['screen'],
          thumbnailSize: { width: 1920, height: 1080 },
        });
        source = screenSources[0];
      }

      if (!source) {
        return { error: 'No capture source available' };
      }

      const thumbnail = source.thumbnail;
      const jpeg = thumbnail.toJPEG(Math.round(SCREEN_CONFIG.JPEG_QUALITY * 100));
      const base64 = jpeg.toString('base64');

      return {
        base64,
        sourceWindow: source.name,
        timestamp: Date.now(),
        width: thumbnail.getSize().width,
        height: thumbnail.getSize().height,
      };
    } catch (err) {
      console.error('[IPC] Screen capture failed:', err);
      return { error: String(err) };
    }
  });

  /** Full primary display for region selection (fixed thumbnail cap for memory). */
  ipcMain.handle(IPC_CHANNELS.CAPTURE_PRIMARY_SCREEN, async () => {
    try {
      const screenSources = await desktopCapturer.getSources({
        types: ['screen'],
        thumbnailSize: { width: 3840, height: 2160 },
      });
      const source = screenSources[0];
      if (!source) {
        return { error: 'No screen source available' };
      }

      const thumbnail = source.thumbnail;
      const jpeg = thumbnail.toJPEG(Math.round(SCREEN_CONFIG.JPEG_QUALITY * 100));
      return {
        base64: jpeg.toString('base64'),
        sourceWindow: source.name,
        timestamp: Date.now(),
        width: thumbnail.getSize().width,
        height: thumbnail.getSize().height,
      };
    } catch (err) {
      console.error('[IPC] Primary screen capture failed:', err);
      return { error: String(err) };
    }
  });

  // ── Region screenshot session (resize overlay to full display) ─

  ipcMain.handle(IPC_CHANNELS.REGION_CAPTURE_BEGIN, async () => {
    if (win.isDestroyed()) {
      return { error: 'window_destroyed' };
    }

    const primary = screen.getPrimaryDisplay();
    const { x, y, width, height } = primary.bounds;

    // Idempotent: double hotkey / overlapping IPC must not lose the original restore bounds.
    if (!regionCaptureSavedBounds) {
      regionCaptureSavedBounds = win.getBounds();
    }

    win.setBounds({ x, y, width, height });
    win.setIgnoreMouseEvents(false);
    win.setAlwaysOnTop(true, 'screen-saver');
    win.focus();

    return { width, height, x, y };
  });

  ipcMain.handle(IPC_CHANNELS.REGION_CAPTURE_END, async () => {
    if (win.isDestroyed()) {
      regionCaptureSavedBounds = null;
      return;
    }

    if (regionCaptureSavedBounds) {
      win.setBounds(regionCaptureSavedBounds);
      regionCaptureSavedBounds = null;
    }

    if (!getIsInteractive()) {
      win.setIgnoreMouseEvents(true, { forward: true });
    }
  });

  win.on('closed', () => {
    regionCaptureSavedBounds = null;
  });

  console.log('[IPC] All handlers registered.');
}
