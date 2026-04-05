/**
 * StealthAI — Audio Transcriber
 *
 * Collects WebM chunks and sends them to Groq Whisper.
 */
import { transcribeAudio } from './groq-client';
import { startAudioCapture, stopAudioCapture } from './audio-capture-renderer';
import { useTranscriptStore } from '../stores/transcript-store';
import { useAppStore } from '../stores/app-store';
import { incrementWhisper, checkLimits } from './rate-limiter';
import { AUDIO_CONFIG } from '../../shared/constants';

let _isActive = false;

/** Stops capture without toggling — safe after wizard tests or errors. */
export function forceStopTranscription(): void {
  if (!_isActive) return;
  stopAudioCapture();
  _isActive = false;
  useAppStore.getState().setStatus('idle');
}

export async function toggleTranscription(): Promise<boolean> {
  const apiKey = await window.stealthAPI.getApiKey();
  if (!apiKey) {
    console.error('No API key provided.');
    return false;
  }

  if (_isActive) {
    stopAudioCapture();
    _isActive = false;
    useAppStore.getState().setStatus('idle');
    return false;
  }

  _isActive = true;
  useAppStore.getState().setStatus('listening');

  // Start continuous audio chunk generation
  await startAudioCapture(async (blob) => {
    if (!_isActive) return;

    // Check rate limit before sending
    const limits = await checkLimits();
    if (!limits.allowed) {
      console.warn('Groq API daily limits reached. Transcriber paused.');
      stopAudioCapture();
      _isActive = false;
      useAppStore.getState().setStatus('idle');
      return;
    }

    try {
      // Create a File from Blob since Groq client expects File/Stream format
      const file = new File([blob], `chunk-${Date.now()}.webm`, { type: AUDIO_CONFIG.MIME_TYPE });
      
      const transcript = await transcribeAudio(file, apiKey);

      if (transcript && transcript.trim()) {
        useTranscriptStore.getState().addSegment(transcript);
        
        // Track the audio seconds we consumed
        await incrementWhisper(AUDIO_CONFIG.CHUNK_DURATION_MS / 1000);
      }
    } catch (err) {
      console.error('Transcription error:', err);
    }
  });

  return true;
}
