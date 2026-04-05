/**
 * StealthAI — Root Application Component
 */

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { AnswerPanel } from './components/AnswerPanel';
import { TranscriptStrip } from './components/TranscriptStrip';
import { StatusIndicator } from './components/StatusIndicator';
import { InputBar } from './components/InputBar';
import { SettingsPanel } from './components/SettingsPanel';
import { ScreenshotSelector } from './components/ScreenshotSelector';
import { ContentMemory } from './components/ContentMemory';
import { SetupWizard } from './components/SetupWizard';
import type { OverlayMode } from '../shared/types';
import { STORE_KEYS } from '../shared/constants';

import { forceStopTranscription, toggleTranscription } from './services/audio-transcriber';
import { useTranscriptStore } from './stores/transcript-store';
import { useAppStore } from './stores/app-store';
import { useContentMemoryStore } from './stores/content-memory-store';

import { submitQuestion, startAutoQuestionDetection, stopAutoQuestionDetection } from './services/ai-orchestrator';
import { setupVisionOrchestrator } from './services/vision-orchestrator';

export default function App() {
  const [showSettings, setShowSettings] = useState(false);
  const [showInput, setShowInput] = useState(false);
  const [currentAnswer, setCurrentAnswer] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [showScreenshotSelector, setShowScreenshotSelector] = useState(false);
  const [showContentMemory, setShowContentMemory] = useState(false);
  const [showSetupWizard, setShowSetupWizard] = useState(false);
  const [bootstrapDone, setBootstrapDone] = useState(false);
  const audioStartedRef = useRef(false);

  const overlayMode = useAppStore((state) => state.overlayMode);
  const appStatus = useAppStore((state) => state.status);
  const apiKeySet = useAppStore((state) => state.apiKeySet);
  const setApiKeySet = useAppStore((state) => state.setApiKeySet);
  const setOverlayMode = useAppStore((state) => state.setOverlayMode);

  const transcriptSegments = useTranscriptStore((state) => state.segments);
  const transcriptLines = transcriptSegments.map((s) => s.text);

  const handleAIUpdate = useCallback((text: string, isDone: boolean) => {
    setCurrentAnswer(text);
    setIsStreaming(!isDone);
  }, []);

  useEffect(() => {
    if (!window.stealthAPI) return;
    const cleanup = window.stealthAPI.onOverlayModeChanged((mode) => {
      setOverlayMode(mode as OverlayMode);
      if (mode === 'interactive') {
        setShowInput(true);
      } else {
        setShowInput(false);
      }
    });
    return cleanup;
  }, [setOverlayMode]);

  useEffect(() => {
    if (!window.stealthAPI) return;
    const cleanup = window.stealthAPI.onHotkeyTriggered((action) => {
      switch (action) {
        case 'clear-context':
          setCurrentAnswer('');
          useTranscriptStore.getState().clear();
          break;
        case 'open-settings':
          setShowSettings(true);
          break;
        case 'push-to-talk':
          setShowInput(true);
          break;
        case 'screenshot-region':
          if (!showSetupWizard) {
            setShowScreenshotSelector(true);
          }
          break;
        default:
          break;
      }
    });
    return cleanup;
  }, [showSetupWizard]);

  useEffect(() => {
    if (!window.stealthAPI) return;
    let cancelled = false;
    (async () => {
      const completed = await window.stealthAPI.getSetting(STORE_KEYS.SETUP_COMPLETED);
      await useContentMemoryStore.getState().loadFromStore();
      const key = await window.stealthAPI.getApiKey();
      if (cancelled) return;
      setApiKeySet(!!key);
      if (completed !== true) {
        setShowSetupWizard(true);
      } else if (!key) {
        setShowSettings(true);
      }
      setBootstrapDone(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [setApiKeySet]);

  useEffect(() => {
    if (!bootstrapDone || showSetupWizard || !apiKeySet) return;

    if (!audioStartedRef.current) {
      audioStartedRef.current = true;
      void toggleTranscription();
    }
    startAutoQuestionDetection(handleAIUpdate);
    setupVisionOrchestrator();

    return () => {
      stopAutoQuestionDetection();
    };
  }, [apiKeySet, bootstrapDone, showSetupWizard, handleAIUpdate]);

  const handleSettingsClose = useCallback(() => {
    setShowSettings(false);
    if (!window.stealthAPI) return;
    window.stealthAPI.getApiKey().then((key) => setApiKeySet(!!key));
  }, [setApiKeySet]);

  const handleWizardComplete = useCallback(() => {
    forceStopTranscription();
    audioStartedRef.current = false;
    setShowSetupWizard(false);
    if (!window.stealthAPI) return;
    window.stealthAPI.getApiKey().then((key) => setApiKeySet(!!key));
  }, [setApiKeySet]);

  return (
    <div className={`app-container ${overlayMode === 'interactive' ? 'interactive-mode' : ''}`}>
      {overlayMode === 'interactive' && <div className="interaction-border" />}

      <div className="overlay-content">
        <AnswerPanel
          answer={currentAnswer}
          isStreaming={isStreaming}
          onClear={() => setCurrentAnswer('')}
        />

        <StatusIndicator
          status={appStatus}
          mode={overlayMode}
          apiKeySet={apiKeySet}
          onOpenMemory={() => setShowContentMemory(true)}
        />

        {showInput && (
          <InputBar
            onSubmit={(question: string) => {
              submitQuestion(question, handleAIUpdate);
            }}
          />
        )}

        <TranscriptStrip lines={transcriptLines} />
      </div>

      {showSettings && <SettingsPanel onClose={handleSettingsClose} />}

      {showContentMemory && <ContentMemory onClose={() => setShowContentMemory(false)} />}

      {showScreenshotSelector && (
        <ScreenshotSelector onClose={() => setShowScreenshotSelector(false)} />
      )}

      {showSetupWizard && <SetupWizard onComplete={handleWizardComplete} />}

      {!apiKeySet && !showSettings && !showSetupWizard && (
        <div className="api-key-warning">
          <span>No API key set.</span>
          <span className="hint">Open Settings (tray) or complete setup.</span>
        </div>
      )}
    </div>
  );
}
