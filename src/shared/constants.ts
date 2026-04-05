/**
 * StealthAI Constants
 */

// ── Groq API ────────────────────────────────────────────────

export const GROQ_BASE_URL = 'https://api.groq.com/openai/v1';

export const GROQ_MODELS = {
  TEXT_FAST: 'llama-3.1-8b-instant',
  TEXT_POWERFUL: 'llama-3.3-70b-versatile',
  /** Stable production vision model (Groq free tier ~1k RPD class). */
  VISION_PRIMARY: 'llama-4-scout-17b-16e-instruct',
  /** Preview fallback — higher RPD but may be deprecated; used only when primary fails safely. */
  VISION_FALLBACK: 'llama-3.2-11b-vision-preview',
  WHISPER: 'whisper-large-v3',
} as const;

// ── Free Tier Rate Limits (per day unless noted) ────────────

export const GROQ_LIMITS = {
  TEXT_FAST_RPD: 14400,       // requests per day
  TEXT_POWERFUL_RPD: 1000,
  /** Conservative daily vision cap for local warnings (aligns with ~1k RPD class on Groq). */
  VISION_PRIMARY_RPD: 1000,
  VISION_FALLBACK_RPD: 7000,
  WHISPER_SECONDS_PER_HOUR: 7200,
  /** Whisper quota is hourly on Groq; we accumulate per calendar day — use a realistic daily audio budget. */
  WHISPER_DAILY_BUDGET_SECONDS: 7200 * 8,
  WARNING_THRESHOLD: 0.80,    // show warning at 80%
  CRITICAL_THRESHOLD: 0.95,   // show critical at 95%
} as const;

// ── Audio Capture ───────────────────────────────────────────

export const AUDIO_CONFIG = {
  CHUNK_DURATION_MS: 5500,    // 5.5 second recording windows
  OVERLAP_MS: 500,            // 0.5 second overlap between chunks
  SEND_INTERVAL_MS: 5000,     // send a new chunk every 5 seconds
  MIME_TYPE: 'audio/webm;codecs=opus', // Chromium MediaRecorder default
  SAMPLE_RATE: 48000,
  DEDUP_OVERLAP_WORDS: 8,     // words to compare for deduplication
} as const;

// ── Screen Capture ──────────────────────────────────────────

export const SCREEN_CONFIG = {
  AUTO_CAPTURE_INTERVAL_MS: 10000,  // every 10 seconds
  JPEG_QUALITY: 0.7,
  PIXEL_DIFF_THRESHOLD: 0.05,      // 5% change to trigger new capture
  PIXEL_DIFF_GRID_SIZE: 10,        // 10x10 sample grid
  PIXEL_DIFF_COLOR_THRESHOLD: 30,  // RGB difference per channel

  // Meeting window detection keywords
  MEETING_WINDOW_KEYWORDS: [
    'Zoom', 'Google Meet', 'Microsoft Teams', 'Teams',
    'Discord', 'Webex', 'Slack', 'Skype',
  ],
} as const;

// ── Global Hotkeys ──────────────────────────────────────────

export const HOTKEYS = {
  TOGGLE_INTERACTION: 'CommandOrControl+Space',
  SCREENSHOT_REGION: 'CommandOrControl+Shift+S',
  PUSH_TO_TALK: 'CommandOrControl+Shift+A',
  CLEAR_CONTEXT: 'CommandOrControl+.',
  TOGGLE_VISIBILITY: 'CommandOrControl+Shift+H',
} as const;

// ── Context Assembly ────────────────────────────────────────

export const CONTEXT_CONFIG = {
  MAX_TRANSCRIPT_TOKENS: 4000,  // ~16,000 chars
  MAX_TOTAL_TOKENS: 120000,     // stay within 128K context
  CHARS_PER_TOKEN: 4,           // rough approximation
  QUESTION_DETECT_INTERVAL_MS: 30000, // poll transcript for questions
  /** Minimum time between auto-triggered AI answers (reduces quota burn from casual chat). */
  AUTO_QUESTION_COOLDOWN_MS: 15000,
  /** Minimum words in recent context before auto-question logic runs. */
  AUTO_QUESTION_MIN_WORDS: 12,
} as const;

// ── Persisted settings keys (never store API keys via these) ─

export const STORE_KEYS = {
  CONTENT_MEMORY: 'content_memory',
  SETUP_COMPLETED: 'setup_completed',
  GROQ_USAGE: 'groq_usage',
} as const;

// ── UI ──────────────────────────────────────────────────────

export const UI_CONFIG = {
  INTERACTION_TIMEOUT_MS: 15000, // auto-exit interactive mode after 15s
  DEFAULT_WIDTH: 420,
  DEFAULT_HEIGHT: 600,
  MIN_WINDOWS_BUILD: 19041,     // Windows 10 20H1 minimum
} as const;
