/**
 * StealthAI — Input Bar
 *
 * Floating text input for direct questions.
 * Appears when overlay enters interactive mode.
 */

import React, { useState, useRef, useEffect } from 'react';

interface InputBarProps {
  onSubmit: (question: string) => void;
}

export function InputBar({ onSubmit }: InputBarProps) {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  // Auto-focus when shown
  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;
    onSubmit(trimmed);
    setQuery('');
  };

  return (
    <form className="input-bar" id="input-bar" onSubmit={handleSubmit}>
      <input
        ref={inputRef}
        type="text"
        className="input-field"
        placeholder="Ask a question..."
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        autoComplete="off"
        spellCheck={false}
      />
      <button type="submit" className="input-submit" disabled={!query.trim()}>
        →
      </button>
    </form>
  );
}
