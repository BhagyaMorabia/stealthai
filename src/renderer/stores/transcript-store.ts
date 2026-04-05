/**
 * StealthAI — Transcript Store
 *
 * Rolling buffer of meeting transcript segments with overlap deduplication.
 */

import { create } from 'zustand';
import type { TranscriptSegment } from '../../shared/types';
import { AUDIO_CONFIG, CONTEXT_CONFIG } from '../../shared/constants';

interface TranscriptState {
  segments: TranscriptSegment[];
  addSegment: (text: string) => void;
  getRecentContext: (maxChars?: number) => string;
  clear: () => void;
}

let segmentCounter = 0;

/**
 * Deduplicates overlapping text between consecutive Whisper chunks.
 * Compares the last N words of the previous chunk with the first N words
 * of the new chunk, and strips the overlap from the new text.
 */
function deduplicateOverlap(previousText: string, newText: string): string {
  if (!previousText || !newText) return newText;

  const overlapWords = AUDIO_CONFIG.DEDUP_OVERLAP_WORDS;
  const prevWords = previousText.trim().split(/\s+/);
  const newWords = newText.trim().split(/\s+/);

  if (prevWords.length < 2 || newWords.length < 2) return newText;

  const tail = prevWords.slice(-overlapWords);

  // Try matching decreasing overlap lengths
  for (let len = Math.min(overlapWords, newWords.length); len >= 2; len--) {
    const candidate = newWords.slice(0, len);
    const tailSlice = tail.slice(tail.length - len);

    const match = tailSlice.every((word, i) =>
      word.toLowerCase() === candidate[i]?.toLowerCase()
    );

    if (match) {
      // Found overlap — return the new text with the overlapping prefix removed
      return newWords.slice(len).join(' ');
    }
  }

  return newText;
}

export const useTranscriptStore = create<TranscriptState>((set, get) => ({
  segments: [],

  addSegment: (rawText: string) => {
    const text = rawText.trim();
    if (!text) return;

    const segments = get().segments;
    const lastSegment = segments[segments.length - 1];

    // Deduplicate overlap with previous segment
    const dedupedText = lastSegment
      ? deduplicateOverlap(lastSegment.text, text)
      : text;

    if (!dedupedText.trim()) return; // Nothing left after dedup

    const newSegment: TranscriptSegment = {
      id: `seg-${++segmentCounter}`,
      text: dedupedText,
      timestamp: Date.now(),
      isDeduped: dedupedText !== text,
    };

    set((state) => {
      const updated = [...state.segments, newSegment];

      // Enforce rolling buffer: keep total text under token limit
      const maxChars = CONTEXT_CONFIG.MAX_TRANSCRIPT_TOKENS * CONTEXT_CONFIG.CHARS_PER_TOKEN;
      let totalChars = updated.reduce((sum, seg) => sum + seg.text.length, 0);

      while (totalChars > maxChars && updated.length > 1) {
        const removed = updated.shift()!;
        totalChars -= removed.text.length;
      }

      return { segments: updated };
    });
  },

  getRecentContext: (maxChars?: number) => {
    const max = maxChars ?? CONTEXT_CONFIG.MAX_TRANSCRIPT_TOKENS * CONTEXT_CONFIG.CHARS_PER_TOKEN;
    const segments = get().segments;

    let result = '';
    for (let i = segments.length - 1; i >= 0; i--) {
      const candidate = segments[i].text + '\n' + result;
      if (candidate.length > max) break;
      result = candidate;
    }

    return result.trim();
  },

  clear: () => set({ segments: [] }),
}));
