/**
 * StealthAI — Transcript Strip Component
 *
 * Compact scrolling strip showing live meeting transcription.
 * Dimmed to avoid distraction, auto-scrolls to latest.
 */

import React, { useRef, useEffect, useState } from 'react';

interface TranscriptStripProps {
  lines: string[];
}

export function TranscriptStrip({ lines }: TranscriptStripProps) {
  const stripRef = useRef<HTMLDivElement>(null);
  const [userScrolled, setUserScrolled] = useState(false);

  // Auto-scroll unless user has manually scrolled up
  useEffect(() => {
    if (!userScrolled && stripRef.current) {
      stripRef.current.scrollTop = stripRef.current.scrollHeight;
    }
  }, [lines, userScrolled]);

  const handleScroll = () => {
    if (!stripRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } = stripRef.current;
    // If user scrolled away from bottom, pause auto-scroll
    const atBottom = scrollHeight - scrollTop - clientHeight < 40;
    setUserScrolled(!atBottom);
  };

  if (lines.length === 0) {
    return (
      <div className="transcript-strip empty" id="transcript-strip">
        <span className="transcript-placeholder">
          Meeting transcript will appear here...
        </span>
      </div>
    );
  }

  return (
    <div
      className="transcript-strip"
      id="transcript-strip"
      ref={stripRef}
      onScroll={handleScroll}
    >
      {lines.map((line, i) => (
        <p key={i} className={`transcript-line ${i === lines.length - 1 ? 'latest' : ''}`}>
          {line}
        </p>
      ))}
    </div>
  );
}
