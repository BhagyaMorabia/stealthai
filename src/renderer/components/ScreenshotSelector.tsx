/**
 * Full-window region selection after main expands the overlay to the primary display.
 * Cropped JPEG is sent through the same vision path as periodic capture.
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { runVisionOnBase64 } from '../services/vision-orchestrator';

type Point = { x: number; y: number };

function containedImageRect(
  cw: number,
  ch: number,
  iw: number,
  ih: number
): { scale: number; ox: number; oy: number; dw: number; dh: number } {
  const scale = Math.min(cw / iw, ch / ih);
  const dw = iw * scale;
  const dh = ih * scale;
  const ox = (cw - dw) / 2;
  const oy = (ch - dh) / 2;
  return { scale, ox, oy, dw, dh };
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

interface Props {
  onClose: () => void;
}

export function ScreenshotSelector({ onClose }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [natural, setNatural] = useState({ w: 0, h: 0 });
  const [dragging, setDragging] = useState(false);
  const [start, setStart] = useState<Point | null>(null);
  const [end, setEnd] = useState<Point | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const teardown = useCallback(async () => {
    try {
      await window.stealthAPI.regionCaptureEnd();
    } catch {
      /* ignore */
    }
    onClose();
  }, [onClose]);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const begin = await window.stealthAPI.regionCaptureBegin();
        if ('error' in begin) {
          setError('Could not enter region mode.');
          setLoading(false);
          return;
        }

        const cap = await window.stealthAPI.capturePrimaryScreen();
        if (cancelled) return;
        if (cap.error || !cap.base64) {
          setError(cap.error || 'Capture failed');
          setLoading(false);
          await window.stealthAPI.regionCaptureEnd();
          return;
        }

        if (imageRef.current) {
          const el = imageRef.current;
          el.onerror = () => {
            if (!cancelled) {
              setError('Failed to load capture');
              setLoading(false);
            }
            void window.stealthAPI.regionCaptureEnd();
          };
          el.onload = () => {
            if (cancelled) return;
            setNatural({
              w: el.naturalWidth,
              h: el.naturalHeight,
            });
            setLoading(false);
          };
          el.src = `data:image/jpeg;base64,${cap.base64}`;
        }
      } catch {
        if (!cancelled) {
          setError('Region capture failed');
          setLoading(false);
        }
        await window.stealthAPI.regionCaptureEnd();
      }
    })();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        void teardown();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      cancelled = true;
      window.removeEventListener('keydown', onKey);
      void window.stealthAPI.regionCaptureEnd();
    };
  }, [teardown]);

  const clientToContainer = (e: React.MouseEvent): Point => {
    const el = containerRef.current;
    if (!el) return { x: 0, y: 0 };
    const r = el.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  const onMouseDown = (e: React.MouseEvent) => {
    if (loading || error) return;
    e.preventDefault();
    setDragging(true);
    const p = clientToContainer(e);
    setStart(p);
    setEnd(p);
  };

  const onMouseMove = (e: React.MouseEvent) => {
    if (!dragging) return;
    setEnd(clientToContainer(e));
  };

  const onMouseUp = () => {
    setDragging(false);
  };

  const cropAndSend = async () => {
    const el = containerRef.current;
    const img = imageRef.current;
    if (!el || !img || !start || !end || natural.w === 0) return;

    const cw = el.clientWidth;
    const ch = el.clientHeight;
    const fit = containedImageRect(cw, ch, natural.w, natural.h);

    const x1 = clamp(Math.min(start.x, end.x), fit.ox, fit.ox + fit.dw);
    const x2 = clamp(Math.max(start.x, end.x), fit.ox, fit.ox + fit.dw);
    const y1 = clamp(Math.min(start.y, end.y), fit.oy, fit.oy + fit.dh);
    const y2 = clamp(Math.max(start.y, end.y), fit.oy, fit.oy + fit.dh);

    if (x2 - x1 < 4 || y2 - y1 < 4) {
      setError('Selection too small');
      return;
    }

    const ix1 = Math.floor((x1 - fit.ox) / fit.scale);
    const iy1 = Math.floor((y1 - fit.oy) / fit.scale);
    const ix2 = Math.ceil((x2 - fit.ox) / fit.scale);
    const iy2 = Math.ceil((y2 - fit.oy) / fit.scale);

    const w = clamp(ix2 - ix1, 1, natural.w);
    const h = clamp(iy2 - iy1, 1, natural.h);

    setSubmitting(true);
    setError(null);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('No canvas context');
      ctx.drawImage(img, ix1, iy1, w, h, 0, 0, w, h);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
      const base64 = dataUrl.replace(/^data:image\/jpeg;base64,/, '');

      const apiKey = await window.stealthAPI.getApiKey();
      if (!apiKey) {
        setError('No API key');
        setSubmitting(false);
        return;
      }

      await runVisionOnBase64(base64, 'Region capture', apiKey);
      await teardown();
    } catch {
      setError('Could not process selection');
      setSubmitting(false);
    }
  };

  const sel =
    start && end
      ? {
          left: Math.min(start.x, end.x),
          top: Math.min(start.y, end.y),
          width: Math.abs(end.x - start.x),
          height: Math.abs(end.y - start.y),
        }
      : null;

  return (
    <div className="screenshot-selector-root" ref={containerRef}>
      <img ref={imageRef} className="screenshot-selector-image" alt="" draggable={false} />

      {loading && <div className="screenshot-selector-loading">Preparing capture…</div>}
      {error && !loading && (
        <div className="screenshot-selector-error">
          <p>{error}</p>
          <button type="button" className="screenshot-selector-btn" onClick={() => void teardown()}>
            Close
          </button>
        </div>
      )}

      {!loading && !error && (
        <>
          <div
            className="screenshot-selector-capture-layer"
            onMouseDown={onMouseDown}
            onMouseMove={onMouseMove}
            onMouseUp={onMouseUp}
            onMouseLeave={onMouseUp}
          />
          {sel && sel.width > 2 && sel.height > 2 && (
            <div
              className="screenshot-selector-marquee"
              style={{
                left: sel.left,
                top: sel.top,
                width: sel.width,
                height: sel.height,
              }}
            />
          )}
          <div className="screenshot-selector-toolbar">
            <span className="screenshot-selector-hint">Drag to select · Esc cancel</span>
            <button
              type="button"
              className="screenshot-selector-btn primary"
              disabled={submitting || !sel || sel.width < 4 || sel.height < 4}
              onClick={() => void cropAndSend()}
            >
              {submitting ? 'Sending…' : 'Analyze region'}
            </button>
            <button type="button" className="screenshot-selector-btn" onClick={() => void teardown()}>
              Cancel
            </button>
          </div>
        </>
      )}
    </div>
  );
}
