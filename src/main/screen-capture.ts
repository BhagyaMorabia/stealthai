/**
 * StealthAI — Screen Capture (Main Process)
 *
 * Periodic screen capture targeting the meeting window specifically,
 * with pixel-diff detection to avoid redundant vision API calls.
 */

import { BrowserWindow, desktopCapturer } from 'electron';
import { SCREEN_CONFIG } from '../shared/constants';
import { IPC_CHANNELS } from '../shared/types';

let captureInterval: ReturnType<typeof setInterval> | null = null;
let previousPixelSample: number[] | null = null;

/**
 * Captures the meeting window (or full screen as fallback).
 * Returns base64 JPEG and source window name.
 */
export async function captureScreen(): Promise<{
  base64: string;
  sourceWindow: string;
  timestamp: number;
} | null> {
  try {
    // Try meeting window first
    const windowSources = await desktopCapturer.getSources({
      types: ['window'],
      thumbnailSize: { width: 1920, height: 1080 },
      fetchWindowIcons: false,
    });

    let source = windowSources.find(s =>
      SCREEN_CONFIG.MEETING_WINDOW_KEYWORDS.some(keyword =>
        s.name.toLowerCase().includes(keyword.toLowerCase())
      )
    );

    // Fallback to full screen
    if (!source) {
      const screenSources = await desktopCapturer.getSources({
        types: ['screen'],
        thumbnailSize: { width: 1920, height: 1080 },
      });
      source = screenSources[0];
    }

    if (!source) return null;

    const thumbnail = source.thumbnail;
    const bitmap = thumbnail.getBitmap();

    if (bitmap.length < 4) return null;

    // We sample exactly 1000 pixels distributed evenly across the image
    const sampleSize = 1000;
    const stride = Math.floor(bitmap.length / (sampleSize * 4)) * 4;
    if (stride === 0) return null;

    const currentSample: number[] = [];
    
    for (let i = 0; i < bitmap.length - 4 && currentSample.length < sampleSize; i += stride) {
      // average the R, G, B channels
      currentSample.push((bitmap[i] + bitmap[i+1] + bitmap[i+2]) / 3);
    }

    if (previousPixelSample && previousPixelSample.length === currentSample.length) {
      let diffAccumulator = 0;
      for (let i = 0; i < currentSample.length; i++) {
        diffAccumulator += Math.abs(currentSample[i] - previousPixelSample[i]);
      }
      const avgDiff = diffAccumulator / currentSample.length;
      
      // If average pixel intensity changed by less than 5/255, skip it to save API calls
      if (avgDiff < 5) {
        return null;
      }
    }

    previousPixelSample = currentSample;

    const jpeg = thumbnail.toJPEG(Math.round(SCREEN_CONFIG.JPEG_QUALITY * 100));

    return {
      base64: jpeg.toString('base64'),
      sourceWindow: source.name,
      timestamp: Date.now(),
    };
  } catch (err) {
    console.error('[ScreenCapture] Error:', err);
    return null;
  }
}

/**
 * Start periodic screen capture.
 */
export function startPeriodicCapture(win: BrowserWindow): void {
  if (captureInterval) return;

  captureInterval = setInterval(async () => {
    const result = await captureScreen();
    if (result) {
      win.webContents.send(IPC_CHANNELS.SCREEN_CAPTURE, result);
    }
  }, SCREEN_CONFIG.AUTO_CAPTURE_INTERVAL_MS);

  console.log(`[ScreenCapture] Started periodic capture every ${SCREEN_CONFIG.AUTO_CAPTURE_INTERVAL_MS}ms.`);
}

/**
 * Stop periodic screen capture.
 */
export function stopPeriodicCapture(): void {
  if (captureInterval) {
    clearInterval(captureInterval);
    captureInterval = null;
    previousPixelSample = null;
    console.log('[ScreenCapture] Stopped periodic capture.');
  }
}
