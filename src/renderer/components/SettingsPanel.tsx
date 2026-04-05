/**
 * StealthAI — Settings Panel
 *
 * Modal for configuring Groq API key and preferences.
 * API key is encrypted via Electron safeStorage (Windows DPAPI).
 */

import React, { useState, useEffect } from 'react';

interface SettingsPanelProps {
  onClose: () => void;
}

export function SettingsPanel({ onClose }: SettingsPanelProps) {
  const [apiKey, setApiKey] = useState('');
  const [hasExistingKey, setHasExistingKey] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!window.stealthAPI) return;
    window.stealthAPI.getApiKey().then((key) => {
      if (key) {
        setHasExistingKey(true);
        // Show masked key
        setApiKey('gsk_' + '•'.repeat(40));
      }
    });
  }, []);

  const handleSave = async () => {
    if (!apiKey.startsWith('gsk_') || apiKey.includes('•')) {
      setMessage('Please enter a valid Groq API key (starts with gsk_)');
      return;
    }

    setSaving(true);
    try {
      const result = await window.stealthAPI.saveApiKey(apiKey);
      if (result.success) {
        setMessage(result.encrypted
          ? '✓ API key saved (encrypted with Windows DPAPI)'
          : '✓ API key saved (⚠ unencrypted — safeStorage unavailable)'
        );
        setHasExistingKey(true);
      }
    } catch (err) {
      setMessage('✕ Failed to save API key');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="settings-overlay" id="settings-panel">
      <div className="settings-panel">
        <div className="settings-header">
          <h2>⚙ Settings</h2>
          <button className="close-btn" onClick={onClose}>✕</button>
        </div>

        <div className="settings-section">
          <label className="settings-label">Groq API Key</label>
          <p className="settings-hint">
            Get your free key at{' '}
            <span className="link-text">console.groq.com</span>
          </p>
          <input
            type="password"
            className="settings-input"
            placeholder="gsk_..."
            value={apiKey}
            onChange={(e) => {
              setApiKey(e.target.value);
              setMessage('');
            }}
            onFocus={() => {
              if (hasExistingKey) {
                setApiKey('');
              }
            }}
          />
          <button
            className="settings-save-btn"
            onClick={handleSave}
            disabled={saving || !apiKey.trim()}
          >
            {saving ? 'Saving...' : hasExistingKey ? 'Update Key' : 'Save Key'}
          </button>
          {message && (
            <p className={`settings-message ${message.startsWith('✓') ? 'success' : 'error'}`}>
              {message}
            </p>
          )}
        </div>

        <div className="settings-section">
          <label className="settings-label">Keyboard Shortcuts</label>
          <div className="hotkey-list">
            <div className="hotkey-item">
              <kbd>Ctrl+Space</kbd>
              <span>Toggle interaction mode</span>
            </div>
            <div className="hotkey-item">
              <kbd>Ctrl+Shift+S</kbd>
              <span>Screenshot region</span>
            </div>
            <div className="hotkey-item">
              <kbd>Ctrl+Shift+A</kbd>
              <span>Push-to-talk</span>
            </div>
            <div className="hotkey-item">
              <kbd>Ctrl+.</kbd>
              <span>Clear context</span>
            </div>
            <div className="hotkey-item">
              <kbd>Ctrl+Shift+H</kbd>
              <span>Show/hide overlay</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
