/**
 * Persistent content memory (resume, briefs, docs) — stored via main process IPC.
 */

import { create } from 'zustand';
import type { ContentMemoryItem } from '../../shared/types';
import { STORE_KEYS } from '../../shared/constants';

interface ContentMemoryState {
  items: ContentMemoryItem[];
  hydrated: boolean;
  loadFromStore: () => Promise<void>;
  addItem: (item: Omit<ContentMemoryItem, 'id' | 'createdAt'> & Partial<Pick<ContentMemoryItem, 'id' | 'createdAt'>>) => void;
  updateItem: (id: string, patch: Partial<Pick<ContentMemoryItem, 'title' | 'content' | 'type'>>) => void;
  removeItem: (id: string) => void;
  formatForPrompt: () => string;
}

async function persist(items: ContentMemoryItem[]): Promise<void> {
  if (!window.stealthAPI) return;
  try {
    await window.stealthAPI.saveSetting(STORE_KEYS.CONTENT_MEMORY, items);
  } catch (e) {
    console.error('Failed to persist content memory:', e);
  }
}

export const useContentMemoryStore = create<ContentMemoryState>((set, get) => ({
  items: [],
  hydrated: false,

  loadFromStore: async () => {
    if (!window.stealthAPI) return;
    const raw = await window.stealthAPI.getSetting(STORE_KEYS.CONTENT_MEMORY);
    const items = Array.isArray(raw) ? (raw as ContentMemoryItem[]) : [];
    set({ items, hydrated: true });
  },

  addItem: (partial) => {
    const id =
      partial.id && partial.id.length > 0
        ? partial.id.slice(0, 64)
        : globalThis.crypto.randomUUID();
    const item: ContentMemoryItem = {
      id,
      title: (partial.title || 'Untitled').slice(0, 200),
      content: (partial.content || '').slice(0, 50_000),
      type: partial.type ?? 'custom',
      createdAt: partial.createdAt ?? Date.now(),
    };
    set((s) => ({ items: [...s.items, item] }));
    void persist(get().items);
  },

  updateItem: (id, patch) => {
    set((s) => ({
      items: s.items.map((it) =>
        it.id === id
          ? {
              ...it,
              title: patch.title !== undefined ? patch.title.slice(0, 200) : it.title,
              content: patch.content !== undefined ? patch.content.slice(0, 50_000) : it.content,
              type: patch.type ?? it.type,
            }
          : it
      ),
    }));
    void persist(get().items);
  },

  removeItem: (id) => {
    set((s) => ({ items: s.items.filter((it) => it.id !== id) }));
    void persist(get().items);
  },

  formatForPrompt: () => {
    const { items } = get();
    if (!items.length) return '';
    const block = items
      .map((i) => `### ${i.title} (${i.type})\n${i.content}`)
      .join('\n\n');
    return block.length > 100_000 ? block.slice(0, 100_000) : block;
  },
}));
