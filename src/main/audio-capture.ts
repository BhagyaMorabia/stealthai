/**
 * StealthAI — Audio Capture (Main Process)
 *
 * Captures system audio (loopback) and microphone via desktopCapturer.
 * Audio is chunked into 5.5-second WebM blobs with 0.5s overlap
 * and sent to the renderer for Groq Whisper transcription.
 *
 * NOTE: The actual MediaRecorder runs in the renderer process because
 * it needs Web Audio API access. This module handles the IPC coordination
 * and the setDisplayMediaRequestHandler setup.
 */

import { BrowserWindow, desktopCapturer, session } from 'electron';

let isCapturing = false;

/**
 * Sets up the display media request handler to allow loopback audio capture.
 * This must be called before the renderer requests audio.
 */
export function setupAudioCapture(win: BrowserWindow): void {
  // Configure the session to allow audio loopback capture
  session.defaultSession.setDisplayMediaRequestHandler((_request, callback) => {
    desktopCapturer.getSources({ types: ['screen'] }).then((sources) => {
      if (sources.length > 0) {
        // Grant access with loopback audio
        callback({ video: sources[0], audio: 'loopback' });
      } else {
        callback({});
      }
    });
  });

  console.log('[AudioCapture] Display media request handler configured for loopback.');
}

export function getIsCapturing(): boolean {
  return isCapturing;
}

export function setIsCapturing(capturing: boolean): void {
  isCapturing = capturing;
}

/** Clear the display-media handler so the session does not retain a stale callback after quit. */
export function teardownAudioCapture(): void {
  try {
    session.defaultSession.setDisplayMediaRequestHandler(null);
  } catch {
    /* ignore */
  }
}
