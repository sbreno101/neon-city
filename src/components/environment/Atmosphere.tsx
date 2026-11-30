import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Color, FogExp2 } from 'three';
import { SCENE_COLORS } from '../../config/palette';
import { sharedUniforms } from '../../shaders/uniforms';
import { useAppStore } from '../../state/useAppStore';
import { damp } from '../../utils/damp';
import { prefersReducedMotion } from '../../utils/device';

interface Props {
  fogDensity: number;
  fadeStart: number;
  fadeEnd: number;
  neonGain: number;
}

/** Seconds between the loader starting to fade and the first light. */
const POWER_DELAY = 0.6;
/** Seconds the power-on wave takes to reach the edge of the city. */
const POWER_DURATION = 3.6;

/**
 * Drives the shared uniforms once per frame (time, breathing fog, neon gain,
 * power-on wave) and mirrors the fog on `scene.fog` for the built-in materials.
 */
export function Atmosphere({ fogDensity, fadeStart, fadeEnd, neonGain }: Props) {
  const scene = useThree((s) => s.scene);
  /** Seconds since the scene became ready; -1 = waiting, Infinity = done. */
  const power = useRef(prefersReducedMotion() ? Infinity : -1);

  useEffect(() => {
    const color = new Color(SCENE_COLORS.fog);
    scene.background = color;
    scene.fog = new FogExp2(color, fogDensity);
    sharedUniforms.uFade.value.set(fadeStart, fadeEnd);
    return () => {
      scene.fog = null;
    };
  }, [scene, fogDensity, fadeStart, fadeEnd]);

  useFrame(({ clock }, delta) => {
    const t = clock.elapsedTime;
    sharedUniforms.uTime.value = t;
    // slow "breathing" of the haze
    const density = fogDensity * (1 + 0.06 * Math.sin(t * 0.11) + 0.03 * Math.sin(t * 0.37));
    sharedUniforms.uFogDensity.value = density;
    if (scene.fog instanceof FogExp2) scene.fog.density = density;
    const u = sharedUniforms.uNeonGain;
    u.value = damp(u.value, neonGain, 6, delta);

    // power-on wave: the neon switches on from downtown outwards, once per visit
    const p = power.current;
    if (p === Infinity) {
      sharedUniforms.uPower.value = 1e5;
    } else if (p < 0) {
      sharedUniforms.uPower.value = 0;
      if (useAppStore.getState().stage === 'ready') power.current = 0;
    } else {
      power.current = p + Math.min(delta, 0.25);
      const x = Math.max(0, (power.current - POWER_DELAY) / POWER_DURATION);
      if (x >= 1) power.current = Infinity;
      sharedUniforms.uPower.value = (fadeEnd + 60) * Math.pow(Math.min(x, 1), 1.6);
    }
  });

  return null;
}
