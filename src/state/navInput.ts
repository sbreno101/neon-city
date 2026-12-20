/**
 * Continuous navigation input (keyboard + on-screen buttons), read by the
 * camera rig every frame. Kept outside React/zustand on purpose: it changes
 * at key-repeat rate and must never trigger re-renders.
 */
export type NavAxis = 'strafe' | 'forward' | 'rotate' | 'tilt' | 'zoom';

/**
 * Held keys: physical key (`event.code`) -> what it typed when pressed. The
 * typed character can change before the release ("+" becomes "=" if Shift is
 * let go first), so releases are matched by the physical key.
 */
const held = new Map<string, string>();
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
  keyDown(key: string, code: string): boolean {
    const k = key.toLowerCase();
    if (!(k in KEY_AXES) && k !== 'shift') return false;
    held.set(code, k);
    return k !== 'shift';
  },
  keyUp(code: string) {
    held.delete(code);
  },
  clear() {
    held.clear();
    for (const a of Object.keys(buttons) as NavAxis[]) buttons[a] = 0;
  },
  setButton(axis: NavAxis, value: number) {
    buttons[axis] = value;
  },
  /** Current axes in [-1, 1] plus the "fast" modifier. */
  read() {
    const axes: Record<NavAxis, number> = { ...buttons };
    let fast = false;
    for (const k of held.values()) {
      if (k === 'shift') fast = true;
      const entry = KEY_AXES[k];
      if (entry) axes[entry[0]] = Math.max(-1, Math.min(1, axes[entry[0]] + entry[1]));
    }
    const active = Object.values(axes).some((v) => v !== 0);
    return { axes, fast, active };
  },
};
