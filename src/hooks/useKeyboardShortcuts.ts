import { useEffect } from 'react';
import { navInput } from '../state/navInput';
import { useAppStore, type CameraMode } from '../state/useAppStore';

const MODE_KEYS: Record<string, CameraMode> = {
  '1': 'cinematic',
  '2': 'orbit',
  '3': 'panorama',
  '4': 'closeup',
};

/**
 * C / Space: cinematic on-off · 1-4: camera modes · F: fullscreen · H: hide UI
 * R: recenter · ?: help · WASD / arrows / Q E / + -: fly (held keys, see navInput).
 */
export function useKeyboardShortcuts(toggleFullscreen: () => void, toggleHelp: () => void) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (navInput.keyDown(e.key, e.code)) {
        e.preventDefault(); // arrows must not scroll anything
        return;
      }
      if (e.repeat) return;
      const s = useAppStore.getState();
      const key = e.key.toLowerCase();
      if (key === 'r') {
        s.recenter();
      } else if (key === '?' || key === '/') {
        toggleHelp();
      } else if (key === 'c' || (key === ' ' && target?.tagName !== 'BUTTON')) {
        e.preventDefault();
        s.toggleCinematic();
      } else if (key in MODE_KEYS) {
        s.setMode(MODE_KEYS[key]);
      } else if (key === 'f') {
        toggleFullscreen();
      } else if (key === 'h') {
        s.toggleUi();
      }
    };
    const onUp = (e: KeyboardEvent) => navInput.keyUp(e.code);
    const onBlur = () => navInput.clear(); // never keep flying after alt-tab
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [toggleFullscreen, toggleHelp]);
}
