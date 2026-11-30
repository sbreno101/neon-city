import { CITY, PITCH, isAvenue } from '../config/city';
import { ACCENT, type AccentIndex } from '../config/palette';
import type { CityData } from './cityGenerator';
import { chance, intRange, mulberry32, range, weighted } from './random';

/**
 * Extra life for the city: flying cars, maglev trains, holographic screens
 * and searchlights. Like the main generator these are pure functions of the
 * city data, deterministic for a given seed, and only output plain data.
 *
 * Streets are never built on (see `cityGenerator.test.ts`), at any height,
 * so everything that travels does it over street centre lines and can never
 * cross a building.
 */

/* ------------------------------------------------------------------------ */
/* Flying cars                                                              */
/* ------------------------------------------------------------------------ */

export interface SkyCar {
  /** 0 = flies along X (constant Z), 1 = along Z. */
  axis: 0 | 1;
  /** Constant coordinate (street centre + lateral offset). */
  coord: number;
  height: number;
  /** The corridor spans [-halfLength, halfLength] along its axis. */
  halfLength: number;
  dir: 1 | -1;
  speed: number;
  offset: number;
  /** Length of the light trail. */
  length: number;
  accent: AccentIndex;
}

/** Corridor altitudes: X and Z corridors never share a level, so they never meet. */
export const SKY_LEVELS: Record<0 | 1, number[]> = {
  0: [27, 50, 80],
  1: [38, 64, 96],
};

export function generateSkyTraffic(city: CityData, count: number, seed = CITY.seed + 11): SkyCar[] {
  const rng = mulberry32(seed);
  const reach = city.farRadius * 0.95;
  const streets: { coord: number; halfLength: number; weight: number }[] = [];
  const kMax = Math.ceil(reach / PITCH);
  for (let k = -kMax - 1; k <= kMax; k++) {
    const coord = (k + 0.5) * PITCH;
    if (Math.abs(coord) > reach * 0.85) continue;
    const halfLength = Math.sqrt(reach * reach - coord * coord);
    // busier near downtown, where the camera spends most of its time
    const weight = halfLength * (Math.abs(coord) < city.coreRadius ? 2.2 : 0.5) * (isAvenue(k) ? 1.4 : 1);
    streets.push({ coord, halfLength, weight });
  }
  const weights = streets.map((s) => s.weight);
  const cars: SkyCar[] = [];
  for (let i = 0; i < count; i++) {
    const s = streets[weighted(rng, weights)];
    const axis = (rng() < 0.5 ? 0 : 1) as 0 | 1;
    const levels = SKY_LEVELS[axis];
    const dir = (rng() < 0.5 ? 1 : -1) as 1 | -1;
    cars.push({
      axis,
      // keep to the right: opposite directions fly 1.8 m apart
      coord: s.coord + dir * 0.9,
      height: levels[intRange(rng, 0, levels.length - 1)] + range(rng, -1.2, 1.2),
      halfLength: s.halfLength,
      dir,
      speed: range(rng, 16, 34),
      offset: rng() * s.halfLength * 2,
      length: range(rng, 7, 16),
      accent: [ACCENT.pink, ACCENT.cyan, ACCENT.white, ACCENT.blue][weighted(rng, [38, 30, 20, 12])] as AccentIndex,
    });
  }
  return cars;
}

/* ------------------------------------------------------------------------ */
/* Maglev trains                                                            */
/* ------------------------------------------------------------------------ */

export interface Train {
  axis: 0 | 1;
  /** Avenue centre line. */
  coord: number;
  /** Height of the bottom of the cars. */
  height: number;
  halfLength: number;
  dir: 1 | -1;
  speed: number;
  offset: number;
  cars: number;
  carLength: number;
  accent: AccentIndex;
}

/** X trains ride lower than Z trains so the two lines cross without meeting. */
const TRAIN_HEIGHT: Record<0 | 1, number> = { 0: 12, 1: 18.5 };
export const TRAIN_CAR = { height: 3, width: 2.6, gap: 0.7 } as const;

export function generateTrains(city: CityData, count: number, seed = CITY.seed + 23): Train[] {
  const rng = mulberry32(seed);
  const avenues: number[] = [];
  const kMax = Math.ceil(city.coreRadius / PITCH);
  for (let k = -kMax - 1; k <= kMax; k++) {
    const coord = (k + 0.5) * PITCH;
    if (isAvenue(k) && Math.abs(coord) < city.coreRadius * 0.75) avenues.push(coord);
  }
  // closest avenues to downtown first, alternating axes
  avenues.sort((a, b) => Math.abs(a) - Math.abs(b));
  const trains: Train[] = [];
  for (let i = 0; i < count && avenues.length > 0; i++) {
    const axis = (i % 2) as 0 | 1;
    const coord = avenues[Math.floor(i / 2) % avenues.length];
    const halfLength = city.farRadius * 1.05; // ends deep in the fog: wrapping is never seen
    trains.push({
      axis,
      coord,
      height: TRAIN_HEIGHT[axis],
      halfLength,
      // parallel lines run in opposite directions
      dir: (Math.floor(i / 2) % 2 === 0 ? 1 : -1) as 1 | -1,
      speed: range(rng, 24, 34),
      offset: rng() * halfLength * 2,
      cars: intRange(rng, 5, 8),
      carLength: range(rng, 8, 10),
      accent: [ACCENT.cyan, ACCENT.pink, ACCENT.purple][i % 3] as AccentIndex,
    });
  }
  return trains;
}

/* ------------------------------------------------------------------------ */
/* Holographic screens                                                      */
/* ------------------------------------------------------------------------ */

export const SCREEN_KINDS = 6;
/** Minimum distance between two screens, so they stay special. */
export const BILLBOARD_SPACING = 16;

export interface Billboard {
  /** Centre of the panel. */
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  /** Yaw that turns the panel normal (+Z) outwards from the facade. */
  rotY: number;
  /** Animated pattern drawn by the shader (0 .. SCREEN_KINDS-1). */
  kind: number;
  accentA: AccentIndex;
  accentB: AccentIndex;
  seed: number;
}

/** Facade normals, with the yaw that points a +Z plane along them. */
const FACES = [
  { nx: 1, nz: 0, rotY: Math.PI / 2 },
  { nx: -1, nz: 0, rotY: -Math.PI / 2 },
  { nx: 0, nz: 1, rotY: 0 },
  { nx: 0, nz: -1, rotY: Math.PI },
] as const;

const PAIRS: [AccentIndex, AccentIndex][] = [
  [ACCENT.pink, ACCENT.cyan],
  [ACCENT.cyan, ACCENT.pink],
  [ACCENT.purple, ACCENT.pink],
  [ACCENT.blue, ACCENT.cyan],
  [ACCENT.pink, ACCENT.white],
];

export function generateBillboards(city: CityData, count: number, seed = CITY.seed + 37): Billboard[] {
  const rng = mulberry32(seed);
  const candidates = city.boxes.filter(
    (b) => !b.far && b.rotY === 0 && b.h >= 18 && Math.hypot(b.x, b.z) > PITCH * 1.2,
  );
  // deterministic shuffle
  for (let i = candidates.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
  }
  const out: Billboard[] = [];
  for (const b of candidates) {
    if (out.length >= count) break;
    const cx = Math.round(b.x / PITCH) * PITCH;
    const cz = Math.round(b.z / PITCH) * PITCH;
    // only faces that look onto a street (not into a neighbouring lot)
    const faces = FACES.filter((f) => {
      const edge = f.nx !== 0 ? cx + f.nx * CITY.block * 0.5 : cz + f.nz * CITY.block * 0.5;
      const face = f.nx !== 0 ? b.x + (f.nx * b.w) / 2 : b.z + (f.nz * b.d) / 2;
      return Math.abs(edge - face) < 2.2;
    });
    if (faces.length === 0) continue;
    const f = faces[intRange(rng, 0, faces.length - 1)];
    const faceW = f.nx !== 0 ? b.d : b.w;
    if (faceW < 5) continue;

    const banner = chance(rng, 0.45);
    let w = banner ? Math.min(faceW * 0.42, range(rng, 2.6, 4.2)) : faceW * range(rng, 0.62, 0.86);
    let h = banner ? w * range(rng, 2.6, 3.6) : w * range(rng, 0.42, 0.62);
    const maxH = b.h - 6;
    if (h > maxH) {
      w *= maxH / h;
      h = maxH;
    }
    if (w < 2.2) continue;
    const yMin = b.y + 3 + h / 2;
    const yMax = b.y + b.h - 2 - h / 2;
    const y = range(rng, yMin, Math.max(yMin, yMin + (yMax - yMin) * 0.85));
    const x = b.x + f.nx * (b.w / 2 + 0.14);
    const z = b.z + f.nz * (b.d / 2 + 0.14);
    if (out.some((o) => Math.hypot(o.x - x, o.z - z) < BILLBOARD_SPACING)) continue;

    const [accentA, accentB] = PAIRS[intRange(rng, 0, PAIRS.length - 1)];
    out.push({
      x,
      y,
      z,
      w,
      h,
      rotY: f.rotY,
      // tall banners favour glyph columns and chevrons, wide screens the rest
      kind: banner ? [3, 1, 0][weighted(rng, [55, 25, 20])] : intRange(rng, 0, SCREEN_KINDS - 1),
      accentA,
      accentB,
      seed: rng() * 100,
    });
  }
  return out;
}

/* ------------------------------------------------------------------------ */
/* Searchlights                                                             */
/* ------------------------------------------------------------------------ */

export interface Searchlight {
  x: number;
  y: number;
  z: number;
  phase: number;
  /** Radians per second (signed). */
  speed: number;
  /** Mean angle from the vertical. */
  tilt: number;
  accent: AccentIndex;
}

export function generateSearchlights(city: CityData, count: number, seed = CITY.seed + 51): Searchlight[] {
  const rng = mulberry32(seed);
  const tops = city.boxes
    .filter((b) => !b.far && b.y + b.h > 55 && Math.hypot(b.x, b.z) > PITCH * 1.5)
    .sort((a, b) => b.y + b.h - (a.y + a.h));
  const out: Searchlight[] = [];
  for (const b of tops) {
    if (out.length >= count) break;
    if (out.some((s) => Math.hypot(s.x - b.x, s.z - b.z) < city.coreRadius * 0.35)) continue;
    out.push({
      x: b.x,
      y: b.y + b.h,
      z: b.z,
      phase: rng() * Math.PI * 2,
      speed: range(rng, 0.12, 0.3) * (rng() < 0.5 ? -1 : 1),
      tilt: range(rng, 0.3, 0.55),
      accent: [ACCENT.white, ACCENT.cyan, ACCENT.pink][weighted(rng, [40, 35, 25])] as AccentIndex,
    });
  }
  return out;
}
