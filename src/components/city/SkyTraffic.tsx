import { useMemo } from 'react';
import {
  AdditiveBlending,
  DoubleSide,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  PlaneGeometry,
  ShaderMaterial,
} from 'three';
import { useDisposable } from '../../hooks/useDisposable';
import { skyCarFragmentShader, skyCarVertexShader } from '../../shaders/extrasShaders';
import { sharedUniforms } from '../../shaders/uniforms';
import { generateSkyTraffic } from '../../utils/cityExtras';
import type { CityData } from '../../utils/cityGenerator';
import { ACCENT_LINEAR, writeColor } from '../../utils/colors';

/**
 * Flying cars streaming along sky corridors above the streets, in several
 * altitude layers. One draw call; every trail is moved in the vertex shader.
 */
export function SkyTraffic({ city, count }: { city: CityData; count: number }) {
  const cars = useMemo(() => generateSkyTraffic(city, count), [city, count]);

  const geometry = useDisposable(() => {
    const base = new PlaneGeometry(1, 1);
    const g = new InstancedBufferGeometry();
    g.index = base.index;
    g.setAttribute('position', base.getAttribute('position'));
    const lane = new Float32Array(cars.length * 4);
    const motion = new Float32Array(cars.length * 4);
    const accent = new Float32Array(cars.length * 3);
    cars.forEach((c, i) => {
      lane.set([c.axis, c.coord, c.height, c.halfLength], i * 4);
      motion.set([c.speed * c.dir, c.offset, c.length, (i * 0.618) % 1], i * 4);
      writeColor(accent, i, ACCENT_LINEAR[c.accent]);
    });
    g.setAttribute('aLane', new InstancedBufferAttribute(lane, 4));
    g.setAttribute('aMotion', new InstancedBufferAttribute(motion, 4));
    g.setAttribute('aAccent', new InstancedBufferAttribute(accent, 3));
    g.instanceCount = cars.length;
    return g;
  }, [cars]);

  const material = useDisposable(
    () =>
      new ShaderMaterial({
        uniforms: { ...sharedUniforms },
        vertexShader: skyCarVertexShader,
        fragmentShader: skyCarFragmentShader,
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        side: DoubleSide,
      }),
    [],
  );

  return <mesh geometry={geometry} material={material} frustumCulled={false} renderOrder={5} />;
}
