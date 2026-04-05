/**
 * StealthAI Shared Type Definitions
 * Used by main process, preload, and renderer.
 */

// ── Transcript ──────────────────────────────────────────────

export interface TranscriptSegment {
  id: string;
  text: string;
  timestamp: number;
  isDeduped: boolean;
}

// ── AI / LLM ────────────────────────────────────────────────

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string | ContentPart[];
}

export interface ContentPart {
  type: 'text' | 'image_url';
  text?: string;
  image_url?: { url: string };
}

export interface LLMResponse {
  text: string;
  model: string;
  tokensUsed: number;
}

// ── Rate Limiting ───────────────────────────────────────────

export interface DailyUsage {
  date: string;           // 'YYYY-MM-DD'
  text_count: number;     // llama-3.1-8b requests
  text_70b_count: number; // llama-3.3-70b requests
  vision_count: number;   // vision model requests
  whisper_seconds: number; // audio seconds consumed
}

export interface RateLimitCheck {
  allowed: boolean;
  percentUsed: number;
  category: string;
}

// ── Screen Capture ──────────────────────────────────────────

export interface ScreenCaptureResult {
  base64: string;
  sourceWindow: string;
  timestamp: number;
  width: number;
  height: number;
}

// ── Content Memory ──────────────────────────────────────────

export interface ContentMemoryItem {
  id: string;
  title: string;
  content: string;
  type: 'resume' | 'document' | 'brief' | 'custom';
  createdAt: number;
}

// ── App State ───────────────────────────────────────────────

export type OverlayMode = 'click-through' | 'interactive';
export type AppStatus = 'idle' | 'listening' | 'processing' | 'error';
export type CaptureState = 'off' | 'audio-only' | 'audio-and-vision';

// ── IPC Channel Names ───────────────────────────────────────

export const IPC_CHANNELS = {
  // Main → Renderer
  OVERLAY_MODE_CHANGED: 'overlay:mode-changed',
  AUDIO_CHUNK: 'audio:chunk',
  SCREEN_CAPTURE: 'screen:capture',
  HOTKEY_TRIGGERED: 'hotkey:triggered',

  // Renderer → Main (handlers in ipc-handlers / preload)
  CAPTURE_SCREEN: 'screen:capture-now',
  CAPTURE_PRIMARY_SCREEN: 'screen:capture-primary',
  REGION_CAPTURE_BEGIN: 'region-capture:begin',
  REGION_CAPTURE_END: 'region-capture:end',
  SAVE_API_KEY: 'settings:save-api-key',
  GET_API_KEY: 'settings:get-api-key',
  SAVE_SETTING: 'settings:save',
  GET_SETTING: 'settings:get',
} as const;
