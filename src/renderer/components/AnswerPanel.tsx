/**
 * StealthAI — Answer Panel Component
 *
 * The primary output area — displays AI responses streamed token by token.
 * Dark glassmorphic card with smooth fade-in animation.
 */

import React, { useRef, useEffect } from 'react';

interface AnswerPanelProps {
  answer: string;
  isStreaming: boolean;
  onClear: () => void;
}

export function AnswerPanel({ answer, isStreaming, onClear }: AnswerPanelProps) {
  const panelRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom as content streams in
  useEffect(() => {
    if (panelRef.current) {
      panelRef.current.scrollTop = panelRef.current.scrollHeight;
    }
  }, [answer]);

  if (!answer) return null;

  return (
    <div className="answer-panel" id="answer-panel">
      <div className="answer-header">
        <span className="answer-label">
          {isStreaming ? '● Thinking...' : '✦ Answer'}
        </span>
        <div className="answer-actions">
          <button
            className="action-btn"
            onClick={() => navigator.clipboard.writeText(answer)}
            title="Copy to clipboard"
          >
            📋
          </button>
          <button
            className="action-btn"
            onClick={onClear}
            title="Clear"
          >
            ✕
          </button>
        </div>
      </div>
      <div className="answer-content" ref={panelRef}>
        {answer}
        {isStreaming && <span className="cursor-blink">▊</span>}
      </div>
    </div>
  );
}
