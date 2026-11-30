import { useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  AdditiveBlending,
  CylinderGeometry,
  DoubleSide,
  Euler,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Quaternion,
  ShaderMaterial,
  Vector3,
} from 'three';
import { useDisposable } from '../../hooks/useDisposable';
import { searchlightFragmentShader, searchlightVertexShader } from '../../shaders/extrasShaders';
import { sharedUniforms } from '../../shaders/uniforms';
import { generateSearchlights } from '../../utils/cityExtras';
import type { CityData } from '../../utils/cityGenerator';
import { ACCENT_LINEAR, writeColor } from '../../utils/colors';

const LENGTH = 340;
const SPREAD = 9;

/** Rooftop searchlights slowly sweeping the purple sky (a handful of instances). */
export function Searchlights({ city, count }: { city: CityData; count: number }) {
  const lights = useMemo(() => generateSearchlights(city, count), [city, count]);

  const material = useDisposable(
    () =>
      new ShaderMaterial({
        uniforms: { ...sharedUniforms },
        vertexShader: searchlightVertexShader,
        fragmentShader: searchlightFragmentShader,
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        side: DoubleSide,
      }),
    [],
  );

  const mesh = useMemo(() => {
    // narrow at the lamp, wide at the far end; base at y = 0
    const geometry = new CylinderGeometry(1, 0.04, 1, 24, 1, true);
    geometry.translate(0, 0.5, 0);
    const accent = new Float32Array(lights.length * 3);
    lights.forEach((l, i) => writeColor(accent, i, ACCENT_LINEAR[l.accent]));
    geometry.setAttribute('aAccent', new InstancedBufferAttribute(accent, 3));
    const instanced = new InstancedMesh(geometry, undefined, lights.length);
    instanced.frustumCulled = false;
    instanced.renderOrder = 3;
    return instanced;
  }, [lights]);

  useEffect(
    () => () => {
      mesh.geometry.dispose();
      mesh.dispose();
    },
    [mesh],
  );

  const tmp = useMemo(
    () => ({ m: new Matrix4(), q: new Quaternion(), e: new Euler(0, 0, 0, 'YXZ'), p: new Vector3(), s: new Vector3() }),
    [],
  );

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    lights.forEach((l, i) => {
      const yaw = l.phase + t * l.speed;
      const tilt = l.tilt + Math.sin(t * 0.23 + l.phase) * 0.12;
      tmp.e.set(tilt, yaw, 0);
      tmp.q.setFromEuler(tmp.e);
      tmp.m.compose(tmp.p.set(l.x, l.y + 0.5, l.z), tmp.q, tmp.s.set(SPREAD, LENGTH, SPREAD));
      mesh.setMatrixAt(i, tmp.m);
    });
    mesh.instanceMatrix.needsUpdate = true;
  });

  return <primitive object={mesh} material={material} />;
}
