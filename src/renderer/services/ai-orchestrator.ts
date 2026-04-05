/**
 * StealthAI — AI Orchestrator
 *
 * Coordinates transcript analysis, vision processing, and AI response streaming.
 * Listens for auto-questions in the transcript and handles manual queries.
 */

import { streamChat } from './groq-client';
import { useTranscriptStore } from '../stores/transcript-store';
import { useSettingsStore } from '../stores/settings-store';
import { useAppStore } from '../stores/app-store';
import { buildMeetingAssistantSystemPrompt } from './context-assembler';
import { CONTEXT_CONFIG } from '../../shared/constants';
import { incrementTextFast, incrementTextPowerful, checkLimits } from './rate-limiter';
import OpenAI from 'openai';

let isAnswering = false;

// Basic regex to detect if a sentence might be a question directed at the assistant implicitly
// "What do you guys think?" "Can we verify that..."
// A robust system would use a small classifier, but regex is fine for the MVP setup.
const QUESTION_REGEX = /\b(what|how|why|when|where|who|can you|could you|should we|do we)\b[^.?!]*\?/i;

export function detectImplicitQuestion(text: string): boolean {
  return QUESTION_REGEX.test(text);
}

export async function submitQuestion(question: string, onUpdate: (text: string, isDone: boolean) => void) {
  if (isAnswering) return; // Prevent concurrent requests

  const apiKey = await window.stealthAPI.getApiKey();
  if (!apiKey) {
    onUpdate('⚠️ Please set your Groq API key in the settings.', true);
    return;
  }

  const limits = await checkLimits();
  if (!limits.allowed) {
    onUpdate('⚠️ Groq API daily limits reached. Try again tomorrow.', true);
    return;
  }

  isAnswering = true;
  useAppStore.getState().setStatus('processing');
  onUpdate('Thinking...', false);

  try {
    const usePowerfulModel = useSettingsStore.getState().selectedModel === 'powerful';

    const systemPrompt = `${buildMeetingAssistantSystemPrompt()}

Only answer the user's specific question using the context above. Keep the answer extremely short and factual.`;

    const messages: OpenAI.Chat.ChatCompletionMessageParam[] = [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: question }
    ];

    let fullAnswer = '';
    const stream = streamChat(messages, apiKey, usePowerfulModel);

    for await (const chunk of stream) {
      fullAnswer += chunk;
      onUpdate(fullAnswer, false);
    }
    
    // Log usage
    if (usePowerfulModel) {
      await incrementTextPowerful();
    } else {
      await incrementTextFast();
    }

    onUpdate(fullAnswer, true);

  } catch (error: any) {
    console.error('AI Error:', error);
    onUpdate(`⚠️ Error: ${error.message || 'Failed to process request.'}`, true);
  } finally {
    isAnswering = false;
    useAppStore.getState().setStatus('idle');
  }
}

/**
 * Periodically scan the transcript to see if someone asked a question.
 * If detected and no active query is running, automatically provide an answer.
 */
let autoCheckInterval: ReturnType<typeof setInterval> | null = null;
let lastAnalyzedText = '';
let lastAutoQuestionTime = 0;

export function startAutoQuestionDetection(onUpdate: (text: string, isDone: boolean) => void) {
  if (autoCheckInterval) return;

  autoCheckInterval = setInterval(() => {
    if (isAnswering || useAppStore.getState().status === 'processing') return;

    const recentContext = useTranscriptStore.getState().getRecentContext(300);
    if (recentContext === lastAnalyzedText) return;

    const wordCount = recentContext.trim().split(/\s+/).filter(Boolean).length;
    if (wordCount < CONTEXT_CONFIG.AUTO_QUESTION_MIN_WORDS) return;

    if (!detectImplicitQuestion(recentContext)) {
      lastAnalyzedText = recentContext;
      return;
    }

    const now = Date.now();
    if (now - lastAutoQuestionTime < CONTEXT_CONFIG.AUTO_QUESTION_COOLDOWN_MS) return;

    lastAnalyzedText = recentContext;
    lastAutoQuestionTime = now;
    const questionPrompt =
      'Someone just asked a question in the meeting. Provide a concise answer or relevant data point based on the context.';
    submitQuestion(questionPrompt, onUpdate);
  }, CONTEXT_CONFIG.QUESTION_DETECT_INTERVAL_MS);
}

export function stopAutoQuestionDetection() {
  if (autoCheckInterval) {
    clearInterval(autoCheckInterval);
    autoCheckInterval = null;
  }
}
