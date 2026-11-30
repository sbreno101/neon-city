import { useMemo } from 'react';
import { BoxGeometry, InstancedBufferAttribute, InstancedBufferGeometry, ShaderMaterial } from 'three';
import { useDisposable } from '../../hooks/useDisposable';
import { maglevFragmentShader, maglevVertexShader } from '../../shaders/extrasShaders';
import { sharedUniforms } from '../../shaders/uniforms';
import { generateTrains, TRAIN_CAR } from '../../utils/cityExtras';
import type { CityData } from '../../utils/cityGenerator';
import { ACCENT_LINEAR, writeColor } from '../../utils/colors';

/**
 * Elevated maglev lines over the avenues: a glowing rail with energy pulses
 * and trains gliding across the whole city. Rails and cars share one
 * instanced draw call; car positions are derived from time on the GPU.
 */
export function Maglev({ city, count }: { city: CityData; count: number }) {
  const trains = useMemo(() => generateTrains(city, count), [city, count]);

  const geometry = useDisposable(() => {
    const base = new BoxGeometry(1, 1, 1);
    base.translate(0, 0.5, 0);
    const g = new InstancedBufferGeometry();
    g.index = base.index;
    g.setAttribute('position', base.getAttribute('position'));
    g.setAttribute('normal', base.getAttribute('normal'));

    const track: number[] = [];
    const car: number[] = [];
    const size: number[] = [];
    const accents: number[] = [];
    trains.forEach((t, ti) => {
      // the rail, just under the cars
      track.push(t.axis, t.coord, t.height - 1.0, t.halfLength);
      car.push(0, 0, 0, ti * 1.7);
      size.push(t.halfLength * 2, 0.35, 0.8);
      accents.push(t.accent);
      for (let k = 0; k < t.cars; k++) {
        track.push(t.axis, t.coord, t.height, t.halfLength);
        car.push(t.speed * t.dir, t.offset - k * (t.carLength + TRAIN_CAR.gap), k === 0 ? 2 : 1, ti * 3.1 + k);
        size.push(t.carLength, TRAIN_CAR.height, TRAIN_CAR.width);
        accents.push(t.accent);
      }
    });
    const n = accents.length;
    const accent = new Float32Array(n * 3);
    accents.forEach((a, i) => writeColor(accent, i, ACCENT_LINEAR[a]));
    g.setAttribute('aTrack', new InstancedBufferAttribute(new Float32Array(track), 4));
    g.setAttribute('aCar', new InstancedBufferAttribute(new Float32Array(car), 4));
    g.setAttribute('aSize', new InstancedBufferAttribute(new Float32Array(size), 3));
    g.setAttribute('aAccent', new InstancedBufferAttribute(accent, 3));
    g.instanceCount = n;
    return g;
  }, [trains]);

  const material = useDisposable(
    () =>
      new ShaderMaterial({
        uniforms: { ...sharedUniforms },
        vertexShader: maglevVertexShader,
        fragmentShader: maglevFragmentShader,
      }),
    [],
  );

  return <mesh geometry={geometry} material={material} frustumCulled={false} />;
}
