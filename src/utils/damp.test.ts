import { describe, expect, it } from 'vitest';
import { damp } from './damp';

/** Value after one second of easing from 0 to 100 at the given frame rate. */
function afterOneSecond(fps: number): number {
  let value = 0;
  for (let frame = 0; frame < fps; frame++) value = damp(value, 100, 3, 1 / fps);
  return value;
}

describe('damp', () => {
  it('moves towards the target, up or down, without passing it', () => {
    const up = damp(0, 10, 5, 1 / 60);
    expect(up).toBeGreaterThan(0);
    expect(up).toBeLessThan(10);

    const down = damp(10, 0, 5, 1 / 60);
    expect(down).toBeLessThan(10);
    expect(down).toBeGreaterThan(0);
  });

  it('gives the same result at 30, 60 and 144 FPS', () => {
    expect(afterOneSecond(30)).toBeCloseTo(afterOneSecond(60), 6);
    expect(afterOneSecond(144)).toBeCloseTo(afterOneSecond(60), 6);
  });

  it('gets there faster with a higher rate', () => {
    expect(damp(0, 10, 8, 1 / 60)).toBeGreaterThan(damp(0, 10, 2, 1 / 60));
  });

  it('stays put at the target or when no time has passed', () => {
    expect(damp(5, 5, 8, 1 / 60)).toBe(5);
    expect(damp(2, 10, 8, 0)).toBe(2);
  });

  it('treats a long pause (e.g. a background tab) as a 0.1 s frame, so nothing jumps', () => {
    expect(damp(0, 10, 5, 30)).toBe(damp(0, 10, 5, 0.1));
  });
});
