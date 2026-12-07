/**
 * gazeGridTracker.ts — 9-Zone Viewport Gaze Grid & Dwell Heatmap Aggregator.
 *
 * Divides the examination viewport into 9 zones:
 * top-left, top-center, top-right,
 * middle-left, center, middle-right,
 * bottom-left, bottom-center, bottom-right.
 */

export type GazeZoneId =
  | 'top-left'
  | 'top-center'
  | 'top-right'
  | 'middle-left'
  | 'center'
  | 'middle-right'
  | 'bottom-left'
  | 'bottom-center'
  | 'bottom-right';

export const GAZE_ZONES: Array<{ id: GazeZoneId; label: string }> = [
  { id: 'top-left', label: 'Top-Left' },
  { id: 'top-center', label: 'Top-Center' },
  { id: 'top-right', label: 'Top-Right' },
  { id: 'middle-left', label: 'Middle-Left' },
  { id: 'center', label: 'Center' },
  { id: 'middle-right', label: 'Middle-Right' },
  { id: 'bottom-left', label: 'Bottom-Left' },
  { id: 'bottom-center', label: 'Bottom-Center' },
  { id: 'bottom-right', label: 'Bottom-Right' },
];

export interface GazeZoneStats {
  dwell_seconds: number;
  sample_count: number;
  percentage: number;
}

export interface GazeHeatmapSummary {
  total_valid_tracking_seconds: number;
  gaze_change_count: number;
  sustained_deviation_count: number;
  zones: Record<GazeZoneId, GazeZoneStats>;
}

export function mapPointToGazeZone(x: number, y: number): GazeZoneId {
  const col = x < 0.333 ? 'left' : x > 0.667 ? 'right' : 'center';
  const row = y < 0.333 ? 'top' : y > 0.667 ? 'bottom' : 'middle';
  if (row === 'middle' && col === 'center') return 'center';
  return `${row}-${col}` as GazeZoneId;
}

export class GazeGridTracker {
  private zones: Record<GazeZoneId, { dwellMs: number; samples: number }>;
  private currentZone: GazeZoneId = 'center';
  private lastSampleAt: number | null = null;
  private gazeChanges = 0;
  private sustainedDeviations = 0;
  private totalValidMs = 0;

  constructor() {
    this.zones = {
      'top-left': { dwellMs: 0, samples: 0 },
      'top-center': { dwellMs: 0, samples: 0 },
      'top-right': { dwellMs: 0, samples: 0 },
      'middle-left': { dwellMs: 0, samples: 0 },
      center: { dwellMs: 0, samples: 0 },
      'middle-right': { dwellMs: 0, samples: 0 },
      'bottom-left': { dwellMs: 0, samples: 0 },
      'bottom-center': { dwellMs: 0, samples: 0 },
      'bottom-right': { dwellMs: 0, samples: 0 },
    };
  }

  recordSample(x: number, y: number, nowMs = Date.now()): GazeZoneId {
    const zone = mapPointToGazeZone(x, y);
    if (this.lastSampleAt !== null) {
      const dt = Math.min(2000, Math.max(0, nowMs - this.lastSampleAt));
      this.zones[this.currentZone].dwellMs += dt;
      this.totalValidMs += dt;
    }
    if (zone !== this.currentZone && this.lastSampleAt !== null) {
      this.gazeChanges += 1;
    }
    this.currentZone = zone;
    this.zones[zone].samples += 1;
    this.lastSampleAt = nowMs;
    return zone;
  }

  incrementSustainedDeviation(): void {
    this.sustainedDeviations += 1;
  }

  getCurrentZone(): GazeZoneId {
    return this.currentZone;
  }

  getSummary(): GazeHeatmapSummary {
    const totalSamples = Object.values(this.zones).reduce((acc, z) => acc + z.samples, 0);
    const zoneOut = {} as Record<GazeZoneId, GazeZoneStats>;

    for (const z of GAZE_ZONES) {
      const st = this.zones[z.id];
      zoneOut[z.id] = {
        dwell_seconds: Number((st.dwellMs / 1000).toFixed(1)),
        sample_count: st.samples,
        percentage: totalSamples > 0 ? Number(((st.samples / totalSamples) * 100).toFixed(1)) : 0,
      };
    }

    return {
      total_valid_tracking_seconds: Number((this.totalValidMs / 1000).toFixed(1)),
      gaze_change_count: this.gazeChanges,
      sustained_deviation_count: this.sustainedDeviations,
      zones: zoneOut,
    };
  }
}
