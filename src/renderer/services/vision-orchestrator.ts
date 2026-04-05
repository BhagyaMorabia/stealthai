/**
 * Vision: periodic screen frames + manual region capture → Groq vision → transcript context.
 */

import { analyzeImage } from './groq-client';
import { useTranscriptStore } from '../stores/transcript-store';
import { useAppStore } from '../stores/app-store';
import { checkLimits, incrementVision } from './rate-limiter';

const VISION_PROMPT =
  "Briefly describe the key informative text or diagram on this slide or screen. Keep it extremely short. Do not mention that it's an image.";

let isProcessingVision = false;
let screenListenerAttached = false;

export async function runVisionOnBase64(
  base64: string,
  _sourceLabel: string,
  apiKey: string
): Promise<void> {
  if (!base64 || isProcessingVision) return;

  const limits = await checkLimits();
  if (!limits.allowed) return;

  isProcessingVision = true;
  useAppStore.getState().setStatus('processing');

  try {
    const summary = await analyzeImage(base64, VISION_PROMPT, apiKey);
    if (summary && summary.trim()) {
      useTranscriptStore.getState().addSegment(`[Screen Context: ${summary.trim()}]`);
      await incrementVision();
    }
  } catch (err) {
    console.error('Vision API error:', err);
  } finally {
    isProcessingVision = false;
    useAppStore.getState().setStatus('idle');
  }
}

export function setupVisionOrchestrator(): void {
  if (!window.stealthAPI || screenListenerAttached) return;
  screenListenerAttached = true;

  window.stealthAPI.onScreenCapture(
    async (data: { base64?: string; sourceWindow?: string }) => {
      const apiKey = await window.stealthAPI.getApiKey();
      if (!apiKey || !data?.base64) return;
      await runVisionOnBase64(data.base64, data.sourceWindow || 'screen', apiKey);
    }
  );
}
