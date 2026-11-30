import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { PerformanceMonitor } from '@react-three/drei';

interface Props {
  min: number;
  max: number;
  /** Reports the DPR that was applied, so the Canvas prop can follow it. */
  onApplied: (dpr: number) => void;
}

/**
 * Adaptive resolution without black flashes.
 *
 * Changing the pixel ratio resizes the canvas, and resizing a canvas clears
 * it. When that happens from React (outside the render loop) the browser can
 * present the cleared, empty canvas for one frame: a black blink. Here every
 * change is queued and applied at the start of a frame, right before the
 * composer renders, so a cleared canvas is never shown.
 */
export function AdaptiveDpr({ min, max, onApplied }: Props) {
  const pending = useRef<number | null>(null);
  const get = useThree((s) => s.get);

  // quality switch: jump to the new profile's top resolution
  useEffect(() => {
    pending.current = max;
  }, [max]);

  useFrame((state) => {
    const next = pending.current;
    if (next === null) return;
    pending.current = null;
    if (Math.abs(next - state.viewport.dpr) < 1e-3) return;
    state.setDpr(next); // resizes renderer synchronously; the composer follows in this same frame
    onApplied(next);
  });

  const step = (delta: number) => {
    const base = pending.current ?? get().viewport.dpr;
    pending.current = Math.min(max, Math.max(min, +(base + delta).toFixed(2)));
  };

  return (
    <PerformanceMonitor
      flipflops={3}
      // decline below ~50 FPS on 60 Hz screens (drei defaults to 40)
      bounds={(refresh) => (refresh > 100 ? [60, 100] : [50, 59])}
      onDecline={() => step(-0.25)}
      onIncline={() => step(0.25)}
    />
  );
}
