/**
 * Builds the system prompt from transcript + content memory (bounded size).
 * When over budget, truncates the transcript block only — header and memory stay intact.
 */

import { useTranscriptStore } from '../stores/transcript-store';
import { useContentMemoryStore } from '../stores/content-memory-store';
import { CONTEXT_CONFIG } from '../../shared/constants';

const MAX_SYSTEM_CHARS = CONTEXT_CONFIG.MAX_TOTAL_TOKENS * CONTEXT_CONFIG.CHARS_PER_TOKEN;

export function buildMeetingAssistantSystemPrompt(): string {
  const transcript = useTranscriptStore.getState().getRecentContext();
  const memoryBlock = useContentMemoryStore.getState().formatForPrompt();

  const header = `You are StealthAI, a concise meeting assistant.
Answer using the context below. Be short and actionable.
Do not say "Based on the transcript" or "I am an AI".`;

  const memorySection = memoryBlock
    ? `CONTENT MEMORY:\n"""\n${memoryBlock}\n"""`
    : '';

  const fixedParts = [header, memorySection].filter(Boolean).join('\n\n');
  let transcriptBody = transcript || 'None yet.';
  const transcriptPrefix = 'MEETING TRANSCRIPT / CONTEXT:\n"""\n';
  const transcriptSuffix = '\n"""';

  let combined = `${fixedParts}\n\n${transcriptPrefix}${transcriptBody}${transcriptSuffix}`;
  const overBy = combined.length - MAX_SYSTEM_CHARS;
  if (overBy > 0) {
    const maxTranscriptLen = Math.max(0, transcriptBody.length - overBy - 3);
    transcriptBody =
      maxTranscriptLen > 0
        ? `${transcriptBody.slice(0, maxTranscriptLen)}...`
        : '(truncated)';
    combined = `${fixedParts}\n\n${transcriptPrefix}${transcriptBody}${transcriptSuffix}`;
  }

  return combined;
}
