import { useCallback, useEffect, useRef, useState } from 'react';
import { STRINGS } from '../../config/strings';
import { useFullscreen } from '../../hooks/useFullscreen';
import { useIdle } from '../../hooks/useIdle';
import { useKeyboardShortcuts } from '../../hooks/useKeyboardShortcuts';
import { useAppStore } from '../../state/useAppStore';
import { isTouchDevice, prefersReducedMotion } from '../../utils/device';
import { ControlBar } from './ControlBar';
import { FpsMeter } from './FpsMeter';
import { HelpPanel } from './HelpPanel';
import { EyeIcon } from './Icons';
import { NavPad } from './NavPad';

/** Idle time before the interface fades away during the cinematic flight. */
const IDLE_MS = 4000;
/** How long the control hints stay on screen after the city lights up. */
const HINT_MS = 9000;
/** How long the "free camera" notice stays up after leaving the cinematic flight. */
const FREECAM_NOTICE_MS = 4500;

/**
 * Minimal overlay: title, control bar, discreet hints. Never covers the city:
 * while the cinematic flight plays and the user is idle, the whole HUD (and
 * the cursor) fades out so the city fills the screen; any movement brings it back.
 */
export function Hud() {
  const uiHidden = useAppStore((s) => s.uiHidden);
  const showFps = useAppStore((s) => s.showFps);
  const ready = useAppStore((s) => s.stage === 'ready');
  const cinematic = useAppStore((s) => s.mode === 'cinematic');
  const toggleUi = useAppStore((s) => s.toggleUi);
  const fullscreen = useFullscreen();
  const touch = isTouchDevice();

  const [settingsOpen, setSettingsOpenRaw] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [hovering, setHovering] = useState(false);
  const [hintVisible, setHintVisible] = useState(true);
  const [notice, setNotice] = useState(false);
  // settings and help never stack on top of each other
  const setSettingsOpen = useCallback((open: boolean | ((o: boolean) => boolean)) => {
    setSettingsOpenRaw((o) => {
      const next = typeof open === 'function' ? open(o) : open;
      if (next) setHelpOpen(false);
      return next;
    });
  }, []);
  const toggleHelp = useCallback(() => {
    setHelpOpen((o) => !o);
    setSettingsOpenRaw(false);
  }, []);
  const closeHelp = useCallback(() => setHelpOpen(false), []);
  useKeyboardShortcuts(fullscreen.toggle, toggleHelp);
  // only auto-hide once the first-visit hints have had their time on screen
  const idle = useIdle(
    IDLE_MS,
    ready && !hintVisible && cinematic && !settingsOpen && !helpOpen && !hovering && !touch,
  );

  // leaving the cinematic flight: say briefly how to get back
  const wasCinematic = useRef(cinematic);
  useEffect(() => {
    if (wasCinematic.current && !cinematic && ready) {
      setNotice(true);
      const t = window.setTimeout(() => setNotice(false), FREECAM_NOTICE_MS);
      wasCinematic.current = cinematic;
      return () => window.clearTimeout(t);
    }
    wasCinematic.current = cinematic;
    if (cinematic) setNotice(false);
  }, [cinematic, ready]);

  useEffect(() => {
    if (!ready) return;
    const t = window.setTimeout(() => setHintVisible(false), HINT_MS);
    return () => window.clearTimeout(t);
  }, [ready]);

  // hide the cursor together with the HUD
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('is-idle', idle);
    return () => root.classList.remove('is-idle');
  }, [idle]);

  if (uiHidden) {
    return (
      <button
        type="button"
        onClick={toggleUi}
        aria-label="Mostrar interface (H)"
        title="Mostrar interface (H)"
        className="btn glass hud-reveal fixed right-3 bottom-3 z-20 opacity-30 transition-opacity hover:opacity-100 focus-visible:opacity-100"
      >
        <EyeIcon />
      </button>
    );
  }

  const visible = ready && !idle;

  return (
    <div
      className={`pointer-events-none fixed inset-0 z-20 transition-opacity ease-out ${
        visible ? 'opacity-100 duration-700' : 'opacity-0 duration-[1400ms]'
      }`}
    >
      <header className="absolute top-0 left-0 p-4 sm:p-6">
        <h1
          className={`neon-title font-display text-xl font-bold tracking-[0.32em] sm:text-3xl ${ready ? 'neon-title-on' : ''}`}
        >
          {STRINGS.title}
        </h1>
        <p className="hud-sub mt-1 font-body text-xs tracking-[0.18em] text-white/60 uppercase sm:text-sm">
          {STRINGS.subtitle}
        </p>
      </header>

      <div
        className={`hud-hint absolute top-24 left-1/2 w-max max-w-[92vw] -translate-x-1/2 text-center transition-all duration-500 sm:top-6 ${
          notice ? 'translate-y-0 opacity-100' : '-translate-y-2 opacity-0'
        }`}
        aria-live="polite"
      >
        <p className="font-display text-[11px] tracking-[0.28em] text-neon-cyan uppercase">{STRINGS.freeCam}</p>
        <p className="mt-1 font-body text-xs tracking-[0.06em] text-white/70">
          {prefersReducedMotion()
            ? STRINGS.freeCamHintReducedMotion
            : touch
              ? STRINGS.freeCamHintTouch
              : STRINGS.freeCamHint}
        </p>
      </div>

      {showFps && (
        // below the free-camera notice on narrow screens, top corner once there is room for both
        <div className="absolute top-44 right-3 sm:top-28 sm:right-6 lg:top-6">
          <FpsMeter />
        </div>
      )}

      <div
        className={`pointer-events-auto absolute bottom-4 left-1/2 w-max -translate-x-1/2 sm:bottom-6 ${ready ? 'hud-rise' : ''}`}
        onPointerEnter={() => setHovering(true)}
        onPointerLeave={() => setHovering(false)}
      >
        <ControlBar
          fullscreen={fullscreen}
          settingsOpen={settingsOpen}
          setSettingsOpen={setSettingsOpen}
          helpOpen={helpOpen}
          toggleHelp={toggleHelp}
        />
      </div>

      {helpOpen && (
        <div className="absolute bottom-[78px] left-1/2 -translate-x-1/2 sm:bottom-[92px]">
          <HelpPanel onClose={closeHelp} />
        </div>
      )}

      {ready && !cinematic && !touch && (
        <div className="pointer-events-auto absolute right-3 bottom-24 sm:right-6 sm:bottom-24">
          <NavPad />
        </div>
      )}

      <footer
        className={`hud-hint absolute bottom-[84px] left-1/2 hidden w-max max-w-[92vw] -translate-x-1/2 text-center font-body text-[11px] leading-4 tracking-[0.08em] text-white/55 transition-opacity duration-1000 sm:block ${
          hintVisible && !settingsOpen && !helpOpen ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <p>{touch ? STRINGS.hintTouch : STRINGS.hint}</p>
        {!touch && <p className="hidden text-white/35 lg:block">{STRINGS.shortcuts}</p>}
      </footer>
    </div>
  );
}
