import { describe, expect, it } from 'vitest';
import { PITCH, isAvenue } from '../config/city';
import { QUALITY_PROFILES } from '../config/quality';
import {
  generateBillboards,
  generateSearchlights,
  generateSkyTraffic,
  generateTrains,
  BILLBOARD_SPACING,
  SCREEN_KINDS,
  SKY_LEVELS,
  TRAIN_CAR,
} from './cityExtras';
import { generateCity, type BoxInstance } from './cityGenerator';

const p = QUALITY_PROFILES.high;
const city = generateCity({
  coreRadiusBlocks: p.coreRadiusBlocks,
  farRadiusBlocks: p.farRadiusBlocks,
  farDensity: p.farDensity,
  farBeams: p.farBeams,
});

function halfExtents(b: BoxInstance): [number, number] {
  if (b.rotY === 0) return [b.w / 2, b.d / 2];
  const c = Math.abs(Math.cos(b.rotY));
  const s = Math.abs(Math.sin(b.rotY));
  return [(b.w * c + b.d * s) / 2, (b.w * s + b.d * c) / 2];
}

/** True when a line (axis, coord) with the given half width touches a box footprint. */
function lineHitsBox(axis: 0 | 1, coord: number, halfWidth: number, b: BoxInstance): boolean {
  const [hx, hz] = halfExtents(b);
  // axis 0 runs along X at constant Z
  return axis === 0 ? Math.abs(b.z - coord) < hz + halfWidth : Math.abs(b.x - coord) < hx + halfWidth;
}

/** Offset of a coordinate from the nearest street centre line. */
const offStreet = (coord: number) => Math.abs(coord - (Math.floor(coord / PITCH) + 0.5) * PITCH);

describe('sky traffic', () => {
  const cars = generateSkyTraffic(city, p.skyCars);

  it('is deterministic', () => {
    expect(generateSkyTraffic(city, p.skyCars)).toEqual(cars);
  });

  it('flies over street centres, never through a building', () => {
    expect(cars).toHaveLength(p.skyCars);
    for (const car of cars) {
      expect(offStreet(car.coord)).toBeLessThan(1.2);
      const hit = city.boxes.some((b) => lineHitsBox(car.axis, car.coord, 0.5, b));
      expect(hit).toBe(false);
    }
  });

  it('keeps X and Z corridors on different altitudes', () => {
    for (const car of cars) {
      const level = SKY_LEVELS[car.axis].some((h) => Math.abs(car.height - h) < 1.5);
      expect(level).toBe(true);
    }
    for (const hx of SKY_LEVELS[0]) for (const hz of SKY_LEVELS[1]) expect(Math.abs(hx - hz)).toBeGreaterThan(6);
  });
});

describe('maglev trains', () => {
  const trains = generateTrains(city, p.trains);

  it('runs over avenues without touching buildings', () => {
    expect(trains).toHaveLength(p.trains);
    for (const t of trains) {
      const k = Math.round(t.coord / PITCH - 0.5);
      expect(isAvenue(k)).toBe(true);
      const hit = city.boxes.some((b) => lineHitsBox(t.axis, t.coord, TRAIN_CAR.width / 2, b));
      expect(hit).toBe(false);
    }
  });

  it('crosses perpendicular lines at different heights', () => {
    const x = trains.filter((t) => t.axis === 0);
    const z = trains.filter((t) => t.axis === 1);
    for (const a of x) for (const b of z) expect(Math.abs(a.height - b.height)).toBeGreaterThan(TRAIN_CAR.height + 1);
  });
});

describe('billboards', () => {
  const screens = generateBillboards(city, p.billboards);

  it('places spaced-out screens with a valid pattern', () => {
    expect(screens.length).toBeGreaterThan(p.billboards * 0.6);
    for (const s of screens) {
      expect(s.kind).toBeGreaterThanOrEqual(0);
      expect(s.kind).toBeLessThan(SCREEN_KINDS);
      expect(s.y - s.h / 2).toBeGreaterThan(2);
      for (const o of screens) if (o !== s) expect(Math.hypot(o.x - s.x, o.z - s.z)).toBeGreaterThanOrEqual(BILLBOARD_SPACING);
    }
  });
});

describe('searchlights', () => {
  it('sits on high rooftops', () => {
    const lights = generateSearchlights(city, p.searchlights);
    expect(lights.length).toBeGreaterThan(0);
    expect(lights.length).toBeLessThanOrEqual(p.searchlights);
    for (const l of lights) expect(l.y).toBeGreaterThan(55);
  });
});
