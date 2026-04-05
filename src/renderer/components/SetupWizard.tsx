/**
 * First-run setup: API validation (no key logging), optional audio test, security reminders.
 */

import React, { useState } from 'react';
import { STORE_KEYS } from '../../shared/constants';
import { validateGroqApiKey } from '../services/groq-client';
import { forceStopTranscription, toggleTranscription } from '../services/audio-transcriber';

interface Props {
  onComplete: () => void;
}

type Step = 0 | 1 | 2 | 3 | 4;

export function SetupWizard({ onComplete }: Props) {
  const [step, setStep] = useState<Step>(0);
  const [apiKey, setApiKey] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [audioTested, setAudioTested] = useState(false);

  const finish = async () => {
    setBusy(true);
    try {
      await window.stealthAPI.saveSetting(STORE_KEYS.SETUP_COMPLETED, true);
      onComplete();
    } finally {
      setBusy(false);
    }
  };

  const saveValidatedKey = async () => {
    const trimmed = apiKey.trim();
    if (!trimmed.startsWith('gsk_') || trimmed.length < 20) {
      setMsg('Enter a valid Groq API key (starts with gsk_).');
      return;
    }
    setBusy(true);
    setMsg('Validating…');
    try {
      const ok = await validateGroqApiKey(trimmed);
      if (!ok) {
        setMsg('Key rejected by Groq. Check the key and network.');
        return;
      }
      await window.stealthAPI.saveApiKey(trimmed);
      setMsg('Key saved securely (encrypted when OS supports it).');
      setStep(2);
    } finally {
      setBusy(false);
    }
  };

  const runAudioTest = async () => {
    setBusy(true);
    setMsg('Listening ~6s — play system audio or speak…');
    try {
      const ok = await toggleTranscription();
      if (!ok) {
        setMsg('Could not start capture (API key or permission).');
        return;
      }
      await new Promise((r) => setTimeout(r, 6000));
      setAudioTested(true);
      setMsg('Capture stopped. Check the transcript strip for text.');
    } catch {
      setMsg('Audio test failed. You can retry from Settings later.');
    } finally {
      forceStopTranscription();
      setBusy(false);
    }
  };

  return (
    <div className="setup-wizard-overlay" role="dialog" aria-modal="true" aria-label="Setup">
      <div className="setup-wizard-card">
        {step === 0 && (
          <>
            <h1>Welcome to StealthAI</h1>
            <p>
              A private overlay for meetings: captions and answers stay on your machine and use your
              Groq key. The overlay window uses Windows capture exclusion so it does not appear in most
              screen shares — verify with OBS or Snipping Tool after setup.
            </p>
            <button type="button" className="setup-wizard-next" onClick={() => setStep(1)}>
              Continue
            </button>
          </>
        )}

        {step === 1 && (
          <>
            <h1>Groq API key</h1>
            <p>
              Keys are stored with OS-backed encryption when available. They are never written to the
              renderer console.
            </p>
            <input
              type="password"
              className="setup-wizard-input"
              placeholder="gsk_…"
              value={apiKey}
              autoComplete="off"
              spellCheck={false}
              onChange={(e) => {
                setApiKey(e.target.value);
                setMsg('');
              }}
            />
            {msg && <p className="setup-wizard-msg">{msg}</p>}
            <div className="setup-wizard-actions">
              <button type="button" className="setup-wizard-secondary" onClick={() => setStep(0)}>
                Back
              </button>
              <button
                type="button"
                className="setup-wizard-next"
                disabled={busy || !apiKey.trim()}
                onClick={() => void saveValidatedKey()}
              >
                {busy ? '…' : 'Validate & save'}
              </button>
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <h1>Audio test</h1>
            <p>Optional: verify loopback + mic capture. Ensure StealthAI can use the screen for system audio.</p>
            {msg && <p className="setup-wizard-msg">{msg}</p>}
            <div className="setup-wizard-actions">
              <button type="button" className="setup-wizard-secondary" onClick={() => setStep(1)}>
                Back
              </button>
              <button
                type="button"
                className="setup-wizard-next"
                disabled={busy}
                onClick={() => void runAudioTest()}
              >
                {busy ? '…' : 'Run 6s capture test'}
              </button>
              <button type="button" className="setup-wizard-link" onClick={() => setStep(3)}>
                Skip
              </button>
            </div>
            {audioTested && (
              <button type="button" className="setup-wizard-next" onClick={() => setStep(3)}>
                Continue
              </button>
            )}
          </>
        )}

        {step === 3 && (
          <>
            <h1>Overlay visibility</h1>
            <p>
              Open <strong>OBS</strong> (Window Capture) or <strong>Snipping Tool</strong> and confirm this
              overlay does not appear to capture tools. If it appears, update Windows (build 19041+) and
              rebuild the native addon.
            </p>
            <div className="setup-wizard-actions">
              <button type="button" className="setup-wizard-secondary" onClick={() => setStep(2)}>
                Back
              </button>
              <button type="button" className="setup-wizard-next" onClick={() => setStep(4)}>
                I understand
              </button>
            </div>
          </>
        )}

        {step === 4 && (
          <>
            <h1>Hotkeys</h1>
            <ul className="setup-wizard-hotkeys">
              <li>
                <kbd>Ctrl+Space</kbd> — Toggle interaction
              </li>
              <li>
                <kbd>Ctrl+Shift+S</kbd> — Region screenshot → vision
              </li>
              <li>
                <kbd>Ctrl+Shift+A</kbd> — Push-to-talk (when interactive)
              </li>
              <li>
                <kbd>Ctrl+.</kbd> — Clear context
              </li>
              <li>
                <kbd>Ctrl+Shift+H</kbd> — Hide/show overlay
              </li>
            </ul>
            <button type="button" className="setup-wizard-next" disabled={busy} onClick={() => void finish()}>
              {busy ? '…' : 'Start StealthAI'}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
