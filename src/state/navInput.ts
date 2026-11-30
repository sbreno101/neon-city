/**
 * Continuous navigation input (keyboard + on-screen buttons), read by the
 * camera rig every frame. Kept outside React/zustand on purpose: it changes
 * at key-repeat rate and must never trigger re-renders.
 */
export type NavAxis = 'strafe' | 'forward' | 'rotate' | 'tilt' | 'zoom';

const keys = new Set<string>();
const buttons: Record<NavAxis, number> = { strafe: 0, forward: 0, rotate: 0, tilt: 0, zoom: 0 };

/** Keyboard layout: WASD / arrows fly, Q E turn, + - zoom, Shift = faster. */
const KEY_AXES: Record<string, [NavAxis, number]> = {
  w: ['forward', 1],
  arrowup: ['forward', 1],
  s: ['forward', -1],
  arrowdown: ['forward', -1],
  a: ['strafe', -1],
  arrowleft: ['strafe', -1],
  d: ['strafe', 1],
  arrowright: ['strafe', 1],
  q: ['rotate', 1],
  e: ['rotate', -1],
  '+': ['zoom', 1],
  '=': ['zoom', 1],
  '-': ['zoom', -1],
};

export const navInput = {
  /** Returns true when the key is a navigation key (and records it). */
  keyDown(key: string): boolean {
    const k = key.toLowerCase();
    if (!(k in KEY_AXES) && k !== 'shift') return false;
    keys.add(k);
    return k !== 'shift';
  },
  keyUp(key: string) {
    keys.delete(key.toLowerCase());
  },
  clear() {
    keys.clear();
    for (const a of Object.keys(buttons) as NavAxis[]) buttons[a] = 0;
  },
  setButton(axis: NavAxis, value: number) {
    buttons[axis] = value;
  },
  /** Current axes in [-1, 1] plus the "fast" modifier. */
  read() {
    const axes: Record<NavAxis, number> = { ...buttons };
    for (const k of keys) {
      const entry = KEY_AXES[k];
      if (entry) axes[entry[0]] = Math.max(-1, Math.min(1, axes[entry[0]] + entry[1]));
    }
    const active = Object.values(axes).some((v) => v !== 0);
    return { axes, fast: keys.has('shift'), active };
  },
};
