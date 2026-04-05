/**
 * StealthAI — Audio Capture (Renderer Process)
 *
 * Captures system loopback and mic, merges them with Web Audio API,
 * and maintains overlapping MediaRecorder instances to generate WebM chunks.
 */

import { AUDIO_CONFIG } from '../../shared/constants';

let audioCtx: AudioContext | null = null;
let captureStream: MediaStream | null = null;
let micStream: MediaStream | null = null;
let mergedStream: MediaStream | null = null;

let currentMediaRecorder: MediaRecorder | null = null;
let chunkInterval: ReturnType<typeof setInterval> | null = null;

export async function startAudioCapture(onChunk: (blob: Blob) => void): Promise<void> {
  if (mergedStream) return; // Already capturing

  try {
    // 1. Get system loopback audio. Main process intercept is set up.
    captureStream = await navigator.mediaDevices.getDisplayMedia({
      video: {
        displaySurface: 'monitor',
      } as any,
      audio: {
        // @ts-ignore
        mandatory: {
          chromeMediaSource: 'desktop'
        }
      }
    });

    // We don't want video tracks, just the audio loopback
    captureStream.getVideoTracks().forEach(t => t.stop());

    // 2. Get microphone audio
    try {
      micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (e) {
      console.warn('Microphone permission denied or no mic available. Capturing only system audio.');
    }

    // 3. Merge streams using Web Audio API
    audioCtx = new AudioContext({ sampleRate: AUDIO_CONFIG.SAMPLE_RATE });
    const dest = audioCtx.createMediaStreamDestination();

    if (captureStream.getAudioTracks().length > 0) {
      const sysSource = audioCtx.createMediaStreamSource(captureStream);
      sysSource.connect(dest);
    }

    if (micStream && micStream.getAudioTracks().length > 0) {
      const micSource = audioCtx.createMediaStreamSource(micStream);
      // Optional: Add some gain control if mic is quiet
      micSource.connect(dest);
    }

    mergedStream = dest.stream;

    if (mergedStream.getAudioTracks().length === 0) {
      throw new Error('No audio tracks were successfully captured');
    }

    startOverlappingRecording(mergedStream, onChunk);

  } catch (err) {
    console.error('Failed to start audio capture:', err);
    stopAudioCapture();
  }
}

/**
 * Handles generating chunks with overlap using two oscillating MediaRecorders.
 * Due to Chromium MediaRecorder constraints, the simplest robust overlap 
 * mechanism is starting a new recorder shortly before the oldest finishes.
 */
function startOverlappingRecording(stream: MediaStream, onChunk: (blob: Blob) => void) {
  // We will kick off a new recording every `SEND_INTERVAL_MS`
  // But each recording goes for `CHUNK_DURATION_MS`
  
  const createRecorder = () => {
    const mr = new MediaRecorder(stream, { mimeType: AUDIO_CONFIG.MIME_TYPE });
    const chunks: Blob[] = [];
    
    mr.ondataavailable = e => { if (e.data.size > 0) chunks.push(e.data); };
    mr.onstop = () => {
      const blob = new Blob(chunks, { type: AUDIO_CONFIG.MIME_TYPE });
      onChunk(blob);
    };
    return mr;
  };

  let currentMr = createRecorder();
  currentMediaRecorder = currentMr;
  currentMr.start();

  chunkInterval = setInterval(() => {
    const nextMr = createRecorder();
    nextMr.start();

    const oldMr = currentMr;
    setTimeout(() => {
      if (oldMr.state !== 'inactive') {
        oldMr.stop();
      }
    }, AUDIO_CONFIG.OVERLAP_MS);

    currentMr = nextMr;
    currentMediaRecorder = nextMr;
  }, AUDIO_CONFIG.SEND_INTERVAL_MS);
}

export function stopAudioCapture() {
  if (chunkInterval) {
    clearInterval(chunkInterval);
    chunkInterval = null;
  }

  if (currentMediaRecorder && currentMediaRecorder.state !== 'inactive') {
    try {
      currentMediaRecorder.stop();
    } catch {
      /* ignore */
    }
  }
  currentMediaRecorder = null;

  if (micStream) {
    micStream.getTracks().forEach(t => t.stop());
    micStream = null;
  }
  if (captureStream) {
    captureStream.getTracks().forEach(t => t.stop());
    captureStream = null;
  }
  
  mergedStream = null;
  
  if (audioCtx) {
    audioCtx.close();
    audioCtx = null;
  }
}
