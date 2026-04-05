/**
 * StealthAI — Status Indicator
 *
 * Shows current overlay mode (click-through / interactive),
 * listening status, and API key status.
 */

import React from 'react';
import type { AppStatus, OverlayMode } from '../../shared/types';

interface StatusIndicatorProps {
  status: AppStatus;
  mode: OverlayMode;
  apiKeySet: boolean;
  onOpenMemory?: () => void;
}

export function StatusIndicator({ status, mode, apiKeySet, onOpenMemory }: StatusIndicatorProps) {
  const statusLabel = {
    idle: 'Idle',
    listening: '● Listening',
    processing: '◉ Processing',
    error: '✕ Error',
  }[status];

  const statusColor = {
    idle: 'var(--color-dim)',
    listening: 'var(--color-success)',
    processing: 'var(--color-accent)',
    error: 'var(--color-danger)',
  }[status];

  return (
    <div className="status-indicator" id="status-indicator">
      <span className="status-dot" style={{ color: statusColor }}>
        {statusLabel}
      </span>
      {!apiKeySet && (
        <span className="status-warning">⚠ No API Key</span>
      )}
      <span className="status-indicator-spacer" aria-hidden />
      {onOpenMemory && (
        <button
          type="button"
          className="status-memory-btn"
          onClick={onOpenMemory}
          title="Content memory"
        >
          Memory
        </button>
      )}
      <span className="status-mode">
        {mode === 'interactive' ? '🔓 Interactive' : '👻 Stealth'}
      </span>
    </div>
  );
}
