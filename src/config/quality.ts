export type QualityLevel = 'low' | 'medium' | 'high';

export interface QualityProfile {
  id: QualityLevel;
  /** Radius (in blocks) of the detailed city core. */
  coreRadiusBlocks: number;
  /** Radius (in blocks) of the simplified skyline ring around the core. */
  farRadiusBlocks: number;
  /** Probability that a block of the far ring receives buildings. */
  farDensity: number;
  /** Device pixel ratio range [min, max]; adaptive resolution moves inside it. */
  dpr: [number, number];
  /** Light trails moving along the streets. */
  traffic: number;
  drones: number;
  particles: number;
  /** Extra light beams on the distant skyline. */
  farBeams: number;
  chromaticAberration: boolean;
  filmGrain: boolean;
  /** Exponential fog density (smaller = see further). */
  fogDensity: number;
  /** Flying cars on the sky corridors above the streets. */
  skyCars: number;
  /** Maglev trains running over the avenues. */
  trains: number;
  /** Animated holographic screens on tower facades. */
  billboards: number;
  /** Sweeping searchlights on rooftops. */
  searchlights: number;
}

export const QUALITY_PROFILES: Record<QualityLevel, QualityProfile> = {
  low: {
    id: 'low',
    coreRadiusBlocks: 8,
    farRadiusBlocks: 16,
    farDensity: 0.45,
    dpr: [0.75, 1],
    traffic: 420,
    drones: 20,
    particles: 300,
    farBeams: 7,
    chromaticAberration: false,
    filmGrain: false,
    fogDensity: 0.0036,
    skyCars: 90,
    trains: 2,
    billboards: 22,
    searchlights: 4,
  },
  medium: {
    id: 'medium',
    coreRadiusBlocks: 11,
    farRadiusBlocks: 22,
    farDensity: 0.6,
    dpr: [1, 1.5],
    traffic: 1150,
    drones: 48,
    particles: 800,
    farBeams: 12,
    chromaticAberration: true,
    filmGrain: true,
    fogDensity: 0.0027,
    skyCars: 200,
    trains: 3,
    billboards: 44,
    searchlights: 6,
  },
  high: {
    id: 'high',
    coreRadiusBlocks: 13,
    farRadiusBlocks: 28,
    farDensity: 0.7,
    dpr: [1, 2],
    traffic: 2000,
    drones: 80,
    particles: 1500,
    farBeams: 18,
    chromaticAberration: true,
    filmGrain: true,
    fogDensity: 0.0022,
    skyCars: 340,
    trains: 4,
    billboards: 70,
    searchlights: 8,
  },
};

export const QUALITY_ORDER: QualityLevel[] = ['low', 'medium', 'high'];
