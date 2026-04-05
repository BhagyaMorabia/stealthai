/**
 * Sidebar for persistent context (resume, briefs, notes) — injected into AI system prompt.
 */

import React, { useEffect, useState } from 'react';
import type { ContentMemoryItem } from '../../shared/types';
import { useContentMemoryStore } from '../stores/content-memory-store';

interface Props {
  onClose: () => void;
}

export function ContentMemory({ onClose }: Props) {
  const items = useContentMemoryStore((s) => s.items);
  const addItem = useContentMemoryStore((s) => s.addItem);
  const updateItem = useContentMemoryStore((s) => s.updateItem);
  const removeItem = useContentMemoryStore((s) => s.removeItem);
  const loadFromStore = useContentMemoryStore((s) => s.loadFromStore);

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [type, setType] = useState<ContentMemoryItem['type']>('brief');

  useEffect(() => {
    void loadFromStore();
  }, [loadFromStore]);

  const handleAdd = () => {
    const t = title.trim();
    const c = content.trim();
    if (!c) return;
    addItem({ title: t || 'Untitled', content: c, type });
    setTitle('');
    setContent('');
  };

  return (
    <div className="content-memory-overlay" role="dialog" aria-label="Content memory">
      <div className="content-memory-backdrop" onClick={onClose} aria-hidden />
      <aside className="content-memory-panel">
        <div className="content-memory-header">
          <h2>Content memory</h2>
          <button type="button" className="close-btn" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>
        <p className="content-memory-intro">
          Text you add here is included in every AI answer (bounded size). Stored locally.
        </p>

        <div className="content-memory-form">
          <select
            className="content-memory-select"
            value={type}
            onChange={(e) => setType(e.target.value as ContentMemoryItem['type'])}
          >
            <option value="resume">Resume</option>
            <option value="document">Document</option>
            <option value="brief">Meeting brief</option>
            <option value="custom">Custom</option>
          </select>
          <input
            className="content-memory-title"
            placeholder="Title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={200}
          />
          <textarea
            className="content-memory-textarea"
            placeholder="Paste or type context…"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            maxLength={50_000}
            rows={5}
          />
          <button type="button" className="content-memory-add-btn" onClick={handleAdd}>
            Add to memory
          </button>
        </div>

        <ul className="content-memory-list">
          {items.map((it) => (
            <li key={it.id} className="content-memory-item">
              <div className="content-memory-item-head">
                <span className="content-memory-item-title">{it.title}</span>
                <span className="content-memory-item-type">{it.type}</span>
                <button
                  type="button"
                  className="content-memory-remove"
                  onClick={() => removeItem(it.id)}
                  aria-label={`Remove ${it.title}`}
                >
                  Remove
                </button>
              </div>
              <textarea
                className="content-memory-item-body"
                value={it.content}
                onChange={(e) => updateItem(it.id, { content: e.target.value })}
                rows={3}
              />
            </li>
          ))}
        </ul>
      </aside>
    </div>
  );
}
