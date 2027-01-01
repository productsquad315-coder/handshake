"use client";

import { useCallback, useRef, useState } from "react";

type Options = {
  onNext: () => void;
  onPrev: () => void;
  canNext: boolean;
  canPrev: boolean;
  /** Fraction of the screen height a drag must pass to change screen. */
  threshold?: number;
};

const INTERACTIVE = "button, a, input, textarea, select, label, audio, [data-no-tap]";

/**
 * Vertical swipe that follows the finger and snaps, plus tap zones:
 * tap the right part of the screen to go forward, the left part to go back.
 */
export function useSwipe({ onNext, onPrev, canNext, canPrev, threshold = 0.18 }: Options) {
  const [drag, setDrag] = useState(0);
  const [dragging, setDragging] = useState(false);
  const start = useRef<{ x: number; y: number; t: number; id: number; interactive: boolean; scroller: HTMLElement | null; scrollTop: number } | null>(null);
  const mode = useRef<"none" | "drag" | "scroll" | "cancel">("none");

  const onPointerDown = useCallback((e: React.PointerEvent<HTMLElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const target = e.target as HTMLElement;
    const interactive = !!target.closest(INTERACTIVE);
    // A screen taller than the phone scrolls itself first; the swipe takes over at its ends.
    // Look it up from the current slide, not the touch target: mid-animation the finger may land on the stage.
    const screen = (e.currentTarget as HTMLElement).querySelector<HTMLElement>('[data-current="true"] .screen');
    const scroller = screen && screen.scrollHeight > screen.clientHeight + 1 ? screen : null;
    start.current = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId, interactive, scroller, scrollTop: scroller?.scrollTop ?? 0 };
    mode.current = "none";
  }, []);

  const onPointerMove = useCallback(
    (e: React.PointerEvent<HTMLElement>) => {
      const s = start.current;
      if (!s || s.id !== e.pointerId) return;
      const dy = e.clientY - s.y;
      const dx = e.clientX - s.x;
      if (mode.current === "none") {
        if (Math.abs(dy) < 8 && Math.abs(dx) < 8) return;
        // Text fields keep their own gestures (selecting text, scrolling).
        const inField = !!(e.target as HTMLElement).closest("textarea, input");
        const vertical = !inField && Math.abs(dy) > Math.abs(dx);
        const sc = s.scroller;
        const canScroll = sc && (dy < 0 ? sc.scrollTop + sc.clientHeight < sc.scrollHeight - 1 : sc.scrollTop > 0);
        mode.current = !vertical ? "cancel" : canScroll ? "scroll" : "drag";
        if (mode.current !== "cancel") (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
        if (mode.current === "drag") {
          (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
          setDragging(true);
        }
      }
      if (mode.current === "scroll" && s.scroller) {
        s.scroller.scrollTop = s.scrollTop - dy;
        return;
      }
      if (mode.current === "drag") {
        const blocked = (dy < 0 && !canNext) || (dy > 0 && !canPrev);
        setDrag(blocked ? dy * 0.25 : dy);
      }
    },
    [canNext, canPrev],
  );

  const finish = useCallback(
    (e: React.PointerEvent<HTMLElement>, cancelled = false) => {
      const s = start.current;
      if (!s || s.id !== e.pointerId) return;
      start.current = null;
      const height = (e.currentTarget as HTMLElement).clientHeight || window.innerHeight;
      if (mode.current === "drag") {
        const dy = e.clientY - s.y;
        const v = dy / Math.max(1, performance.now() - s.t); // px per ms
        setDragging(false);
        setDrag(0);
        if (cancelled) return;
        if ((dy < -height * threshold || v < -0.5) && canNext) onNext();
        else if ((dy > height * threshold || v > 0.5) && canPrev) onPrev();
        return;
      }
      if (mode.current === "scroll") {
        mode.current = "none";
        return;
      }
      if (mode.current === "none" && !cancelled && !s.interactive) {
        // A tap. Ignore taps that selected text.
        if (window.getSelection?.()?.toString()) return;
        const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
        const x = e.clientX - rect.left;
        if (x > rect.width * 0.35) {
          if (canNext) onNext();
        } else if (canPrev) onPrev();
      }
      mode.current = "none";
    },
    [canNext, canPrev, onNext, onPrev, threshold],
  );

  return {
    drag,
    dragging,
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp: (e: React.PointerEvent<HTMLElement>) => finish(e),
      onPointerCancel: (e: React.PointerEvent<HTMLElement>) => finish(e, true),
    },
  };
}
