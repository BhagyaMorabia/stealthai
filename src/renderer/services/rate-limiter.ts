/**
 * StealthAI — Rate Limiter
 *
 * Tracks local daily Groq API usage and emits warnings if nearing limits.
 * Operates purely locally via electron-store.
 */
import type { DailyUsage, RateLimitCheck } from '../../shared/types';
import { GROQ_LIMITS, STORE_KEYS } from '../../shared/constants';

// We store our tracking data in electron-store under the 'groq_usage' key
export async function getTodayUsage(): Promise<DailyUsage> {
  const today = new Date().toISOString().split('T')[0];
  const raw = await window.stealthAPI.getSetting(STORE_KEYS.GROQ_USAGE);
  let usage: DailyUsage | null = null;
  try {
    if (typeof raw === 'string' && raw) usage = JSON.parse(raw) as DailyUsage;
    else if (raw && typeof raw === 'object') usage = raw as DailyUsage;
  } catch {
    /* ignore */
  }

  if (!usage || usage.date !== today) {
    usage = {
      date: today,
      text_count: 0,
      text_70b_count: 0,
      vision_count: 0,
      whisper_seconds: 0,
    };
    await window.stealthAPI.saveSetting(STORE_KEYS.GROQ_USAGE, JSON.stringify(usage));
  }
  
  return usage;
}

async function updateUsage(updater: (usage: DailyUsage) => void) {
  const usage = await getTodayUsage();
  updater(usage);
  await window.stealthAPI.saveSetting(STORE_KEYS.GROQ_USAGE, JSON.stringify(usage));
}

export async function incrementTextFast() {
  await updateUsage(u => u.text_count++);
}

export async function incrementTextPowerful() {
  await updateUsage(u => u.text_70b_count++);
}

export async function incrementVision() {
  await updateUsage(u => u.vision_count++);
}

export async function incrementWhisper(seconds: number) {
  await updateUsage(u => u.whisper_seconds += seconds);
}

export async function checkLimits(): Promise<RateLimitCheck> {
  const usage = await getTodayUsage();
  
  const whisperPercent = usage.whisper_seconds / GROQ_LIMITS.WHISPER_DAILY_BUDGET_SECONDS;
  const fastTextPercent = usage.text_count / GROQ_LIMITS.TEXT_FAST_RPD;
  const powerfulPercent = usage.text_70b_count / GROQ_LIMITS.TEXT_POWERFUL_RPD;
  const visionPercent = usage.vision_count / GROQ_LIMITS.VISION_PRIMARY_RPD;
  
  const maxPercent = Math.max(whisperPercent, fastTextPercent, powerfulPercent, visionPercent);
  
  let category = '';
  if (maxPercent === whisperPercent) category = 'Whisper Audio';
  else if (maxPercent === fastTextPercent) category = 'Text (Fast)';
  else if (maxPercent === powerfulPercent) category = 'Text (Powerful)';
  else category = 'Vision';

  return {
    allowed: maxPercent < 1.0,
    percentUsed: maxPercent,
    category
  };
}
