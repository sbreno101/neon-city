import { useEffect, useMemo } from 'react';
import {
  AdditiveBlending,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  PlaneGeometry,
  Quaternion,
  ShaderMaterial,
  Vector3,
} from 'three';
import { useDisposable } from '../../hooks/useDisposable';
import { billboardFragmentShader, billboardVertexShader } from '../../shaders/extrasShaders';
import { sharedUniforms } from '../../shaders/uniforms';
import { generateBillboards } from '../../utils/cityExtras';
import type { CityData } from '../../utils/cityGenerator';
import { ACCENT_LINEAR, writeColor } from '../../utils/colors';

/**
 * Holographic screens on tower facades: equalisers, glyph tickers, rings,
 * oscilloscopes, chevrons and mini synthwave suns — all drawn and animated
 * in one shader, one draw call, no textures.
 */
export function Billboards({ city, count }: { city: CityData; count: number }) {
  const screens = useMemo(() => generateBillboards(city, count), [city, count]);

  const material = useDisposable(
    () =>
      new ShaderMaterial({
        uniforms: { ...sharedUniforms },
        vertexShader: billboardVertexShader,
        fragmentShader: billboardFragmentShader,
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
      }),
    [],
  );

  const mesh = useMemo(() => {
    const geometry = new PlaneGeometry(1, 1);
    const n = screens.length;
    const params = new Float32Array(n * 4);
    const colA = new Float32Array(n * 3);
    const colB = new Float32Array(n * 3);
    const instanced = new InstancedMesh(geometry, undefined, n);
    const m = new Matrix4();
    const q = new Quaternion();
    const up = new Vector3(0, 1, 0);
    const pos = new Vector3();
    const scale = new Vector3();
    screens.forEach((s, i) => {
      q.setFromAxisAngle(up, s.rotY);
      m.compose(pos.set(s.x, s.y, s.z), q, scale.set(s.w, s.h, 1));
      instanced.setMatrixAt(i, m);
      params.set([s.kind, s.seed, s.w, s.h], i * 4);
      writeColor(colA, i, ACCENT_LINEAR[s.accentA]);
      writeColor(colB, i, ACCENT_LINEAR[s.accentB]);
    });
    geometry.setAttribute('aScreen', new InstancedBufferAttribute(params, 4));
    geometry.setAttribute('aColA', new InstancedBufferAttribute(colA, 3));
    geometry.setAttribute('aColB', new InstancedBufferAttribute(colB, 3));
    instanced.computeBoundingSphere();
    instanced.renderOrder = 3;
    return instanced;
  }, [screens]);

  useEffect(
    () => () => {
      mesh.geometry.dispose();
      mesh.dispose();
    },
    [mesh],
  );

  return <primitive object={mesh} material={material} />;
}
