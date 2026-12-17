import { useEffect, useRef } from 'react';
import { STRINGS } from '../../config/strings';
import { usePanelFocus } from '../../hooks/usePanelFocus';
import { isTouchDevice, prefersReducedMotion } from '../../utils/device';

/** Controls cheat sheet (mouse/keyboard or touch, depending on the device). */
export function HelpPanel({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  usePanelFocus(ref);
  const touch = isTouchDevice();

  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement;
      if (ref.current && !ref.current.contains(target) && !target.closest('[data-help-toggle]')) onClose();
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  return (
    <div
      ref={ref}
      tabIndex={-1}
      className="glass panel-in pointer-events-auto w-[min(92vw,26rem)] rounded-2xl p-5 outline-none"
      role="dialog"
      aria-label={STRINGS.helpTitle}
    >
      <h2 className="font-display text-xs tracking-[0.3em] text-neon-cyan uppercase">{STRINGS.helpTitle}</h2>
      <dl className="mt-4 space-y-2 text-sm">
        {STRINGS.helpRows.map(([action, desktop, mobile]) => (
          <div key={action} className="flex items-baseline justify-between gap-4 border-b border-white/5 pb-2 last:border-0">
            <dt className="text-white/60">{action}</dt>
            <dd className="text-right font-semibold tracking-wide text-white/90">{touch ? mobile : desktop}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 text-xs leading-5 text-white/45">
        {prefersReducedMotion() ? STRINGS.freeCamHintReducedMotion : STRINGS.freeCamHint}
      </p>
    </div>
  );
}
