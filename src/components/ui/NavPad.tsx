import { useEffect, type ReactNode } from 'react';
import { STRINGS } from '../../config/strings';
import { navInput, type NavAxis } from '../../state/navInput';
import { useAppStore } from '../../state/useAppStore';
import { ChevronIcon, MinusIcon, PlusIcon, RotateIcon, TargetIcon } from './Icons';

/** A button that drives a navigation axis for as long as it is held. */
function HoldButton({ axis, value, label, children }: { axis: NavAxis; value: number; label: string; children: ReactNode }) {
  const release = () => navInput.setButton(axis, 0);
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      className="btn pad-btn"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        navInput.setButton(axis, value);
      }}
      onPointerUp={release}
      onPointerCancel={release}
      onLostPointerCapture={release}
      onContextMenu={(e) => e.preventDefault()}
    >
      {children}
    </button>
  );
}

/**
 * On-screen navigation pad for the free camera — press and hold to fly,
 * turn and zoom; the centre button recentres. Mirrors WASD / Q E / + -.
 */
export function NavPad() {
  const recenter = useAppStore((s) => s.recenter);
  useEffect(() => () => navInput.clear(), []);
  const p = STRINGS.pad;

  return (
    <div className="glass pad-in grid grid-cols-3 gap-0.5 rounded-2xl p-1.5" role="group" aria-label={STRINGS.freeCam}>
      <HoldButton axis="rotate" value={1} label={p.rotateLeft}>
        <RotateIcon />
      </HoldButton>
      <HoldButton axis="forward" value={1} label={p.forward}>
        <ChevronIcon dir="up" />
      </HoldButton>
      <HoldButton axis="rotate" value={-1} label={p.rotateRight}>
        <RotateIcon flip />
      </HoldButton>

      <HoldButton axis="strafe" value={-1} label={p.left}>
        <ChevronIcon dir="left" />
      </HoldButton>
      <button type="button" title={STRINGS.recenter} aria-label={STRINGS.recenter} className="btn btn-active pad-btn" onClick={recenter}>
        <TargetIcon />
      </button>
      <HoldButton axis="strafe" value={1} label={p.right}>
        <ChevronIcon dir="right" />
      </HoldButton>

      <HoldButton axis="zoom" value={-1} label={p.zoomOut}>
        <MinusIcon />
      </HoldButton>
      <HoldButton axis="forward" value={-1} label={p.back}>
        <ChevronIcon dir="down" />
      </HoldButton>
      <HoldButton axis="zoom" value={1} label={p.zoomIn}>
        <PlusIcon />
      </HoldButton>
    </div>
  );
}
