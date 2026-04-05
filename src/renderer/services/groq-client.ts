/**
 * StealthAI — Groq Unified Client
 *
 * Provides a unified API interface to Groq using the official openai npm package 
 * (since Groq is OpenAI API compatible).
 */

import OpenAI from 'openai';
import { GROQ_BASE_URL, GROQ_MODELS } from '../../shared/constants';

let _client: OpenAI | null = null;
let _currentKey: string | null = null;

function getClient(apiKey: string): OpenAI {
  if (apiKey !== _currentKey || !_client) {
    _client = new OpenAI({
      apiKey,
      baseURL: GROQ_BASE_URL,
      // Required for browser-like environments; safe here — this is Electron's sandboxed renderer,
      // no arbitrary web origin, and keys never go to the open internet except Groq HTTPS.
      dangerouslyAllowBrowser: true,
    });
    _currentKey = apiKey;
  }
  return _client;
}

function httpStatus(err: unknown): number | undefined {
  if (err && typeof err === 'object') {
    const o = err as Record<string, unknown>;
    if (typeof o.status === 'number') return o.status;
    if (typeof o.statusCode === 'number') return o.statusCode;
    const res = o.response as Record<string, unknown> | undefined;
    if (res && typeof res.status === 'number') return res.status;
  }
  return undefined;
}

function shouldRetryVisionWithFallback(err: unknown): boolean {
  const status = httpStatus(err);
  if (status === 401 || status === 429) return false;
  return true;
}

export async function transcribeAudio(file: File, apiKey: string): Promise<string> {
  const client = getClient(apiKey);
  
  const transcription = await client.audio.transcriptions.create({
    file,
    model: GROQ_MODELS.WHISPER,
    response_format: 'text',
  });
  
  return transcription as unknown as string;
}

export async function* streamChat(
  messages: OpenAI.Chat.ChatCompletionMessageParam[],
  apiKey: string,
  usePowerfulModel = false
): AsyncGenerator<string> {
  const client = getClient(apiKey);
  const stream = await client.chat.completions.create({
    model: usePowerfulModel ? GROQ_MODELS.TEXT_POWERFUL : GROQ_MODELS.TEXT_FAST,
    messages,
    stream: true,
  });

  for await (const chunk of stream) {
    if (chunk.choices[0]?.delta?.content) {
      yield chunk.choices[0].delta.content;
    }
  }
}

async function visionCompletion(
  client: OpenAI,
  model: string,
  prompt: string,
  base64Image: string
): Promise<string> {
  const response = await client.chat.completions.create({
    model,
    messages: [
      {
        role: 'user',
        content: [
          { type: 'text', text: prompt },
          { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${base64Image}` } },
        ],
      },
    ],
  });
  return response.choices[0]?.message?.content || '';
}

export async function analyzeImage(
  base64Image: string,
  prompt: string,
  apiKey: string
): Promise<string> {
  const client = getClient(apiKey);
  try {
    return await visionCompletion(client, GROQ_MODELS.VISION_PRIMARY, prompt, base64Image);
  } catch (err) {
    if (!shouldRetryVisionWithFallback(err)) throw err;
    return await visionCompletion(client, GROQ_MODELS.VISION_FALLBACK, prompt, base64Image);
  }
}

/** Validates a key with a minimal chat call; does not log the key. */
export async function validateGroqApiKey(apiKey: string): Promise<boolean> {
  if (!apiKey || typeof apiKey !== 'string' || apiKey.length > 256 || !apiKey.startsWith('gsk_')) {
    return false;
  }
  try {
    const client = getClient(apiKey);
    await client.chat.completions.create({
      model: GROQ_MODELS.TEXT_FAST,
      messages: [{ role: 'user', content: 'Reply with exactly: OK' }],
      max_tokens: 4,
    });
    return true;
  } catch {
    return false;
  }
}
