import { create } from 'zustand';
import {
  computeDigitalMicroscope,
  DIGITAL_OBJECTIVES,
  getSpecimenById,
} from '../physics/digitalMicroscope';

export type DigitalScopeCameraPreset = 'overview' | 'screen' | 'stage' | 'top';

export interface DigitalScopePoint {
  id: string;
  specimenId: string;
  objectiveLabel: string;
  totalMag: number;
  fovUm: number;
  focusMm: number;
  sharpnessPct: number;
}

interface DigitalMicroscopeStore {
  specimenId: string;
  objectiveIndex: 0 | 1 | 2 | 3;
  focusMm: number; // 0.50 .. 2.40 mm
  stageXMm: number; // -1.0 .. +1.0 mm
  stageYMm: number; // -1.0 .. +1.0 mm
  ledPct: number; // 0 .. 100 %
  showReticle: boolean;
  showLabels: boolean;
  showCalculations: boolean;
  explodeAmount: number;
  cameraPreset: DigitalScopeCameraPreset;
  cameraTrigger: number;

  points: DigitalScopePoint[];

  // Task progress flags
  achievedSharpFocus: boolean;
  pannedStage: boolean;
  visitedHighMag: boolean;
  adjustedLed: boolean;
  mysterySolved: boolean;
  mysteryFeedback: { status: 'idle' | 'correct' | 'wrong'; message: string };

  // Actions
  setSpecimenId: (id: string) => void;
  setObjectiveIndex: (idx: 0 | 1 | 2 | 3) => void;
  setFocusMm: (mm: number) => void;
  autoFocus: () => void;
  setStageXMm: (x: number) => void;
  setStageYMm: (y: number) => void;
  centerStage: () => void;
  setLedPct: (pct: number) => void;
  setShowReticle: (v: boolean) => void;
  setShowLabels: (v: boolean) => void;
  setShowCalculations: (v: boolean) => void;
  setExplodeAmount: (v: number) => void;
  setCameraPreset: (preset: DigitalScopeCameraPreset) => void;

  recordPoint: () => void;
  clearMeasurements: () => void;
  checkMysterySize: (guessUm: number) => void;
}

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

export const useDigitalMicroscopeStore = create<DigitalMicroscopeStore>((set, get) => ({
  specimenId: 'onion',
  objectiveIndex: 0,
  focusMm: 2.05, // Start slightly defocused so the student immediately sharpens the image!
  stageXMm: 0.0,
  stageYMm: 0.0,
  ledPct: 80,
  showReticle: true,
  showLabels: true,
  showCalculations: false,
  explodeAmount: 0,
  cameraPreset: 'overview',
  cameraTrigger: 0,

  points: [],

  achievedSharpFocus: false,
  pannedStage: false,
  visitedHighMag: false,
  adjustedLed: false,
  mysterySolved: false,
  mysteryFeedback: { status: 'idle', message: '' },

  setSpecimenId: (id) => set({ specimenId: id }),

  setObjectiveIndex: (idx) =>
    set((state) => {
      const obj = DIGITAL_OBJECTIVES[idx];
      const clampedFocus = Math.max(obj.minSafeFocusMm, state.focusMm);
      const phys = computeDigitalMicroscope(state.specimenId, idx, clampedFocus, state.ledPct);
      return {
        objectiveIndex: idx,
        focusMm: clampedFocus,
        visitedHighMag: state.visitedHighMag || idx >= 2,
        achievedSharpFocus: state.achievedSharpFocus || phys.sharpnessPct >= 92,
      };
    }),

  setFocusMm: (mm) =>
    set((state) => {
      const obj = DIGITAL_OBJECTIVES[state.objectiveIndex];
      const clamped = Math.round(clamp(mm, obj.minSafeFocusMm, 2.4) * 100) / 100;
      const phys = computeDigitalMicroscope(
        state.specimenId,
        state.objectiveIndex,
        clamped,
        state.ledPct
      );
      return {
        focusMm: clamped,
        achievedSharpFocus: state.achievedSharpFocus || phys.sharpnessPct >= 92,
      };
    }),

  autoFocus: () =>
    set((state) => {
      const obj = DIGITAL_OBJECTIVES[state.objectiveIndex];
      return {
        focusMm: obj.optimalFocusMm,
        achievedSharpFocus: true,
      };
    }),

  setStageXMm: (x) =>
    set((state) => {
      const clamped = Math.round(clamp(x, -1, 1) * 100) / 100;
      return {
        stageXMm: clamped,
        pannedStage: state.pannedStage || Math.abs(clamped) >= 0.25,
      };
    }),

  setStageYMm: (y) =>
    set((state) => {
      const clamped = Math.round(clamp(y, -1, 1) * 100) / 100;
      return {
        stageYMm: clamped,
        pannedStage: state.pannedStage || Math.abs(clamped) >= 0.25,
      };
    }),

  centerStage: () => set({ stageXMm: 0, stageYMm: 0 }),

  setLedPct: (pct) =>
    set((state) => {
      const clamped = Math.round(clamp(pct, 0, 100) / 5) * 5;
      return {
        ledPct: clamped,
        adjustedLed: state.adjustedLed || Math.abs(clamped - 80) >= 15,
      };
    }),

  setShowReticle: (v) => set({ showReticle: v }),
  setShowLabels: (v) => set({ showLabels: v }),
  setShowCalculations: (v) => set({ showCalculations: v }),
  setExplodeAmount: (v) => set({ explodeAmount: clamp(v, 0, 1) }),
  setCameraPreset: (preset) =>
    set((state) => ({ cameraPreset: preset, cameraTrigger: state.cameraTrigger + 1 })),

  recordPoint: () => {
    const s = get();
    const phys = computeDigitalMicroscope(
      s.specimenId,
      s.objectiveIndex,
      s.focusMm,
      s.ledPct
    );
    const pt: DigitalScopePoint = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      specimenId: s.specimenId,
      objectiveLabel: phys.objective.label,
      totalMag: phys.totalMag,
      fovUm: phys.fovUm,
      focusMm: s.focusMm,
      sharpnessPct: phys.sharpnessPct,
    };
    set((state) => ({ points: [...state.points, pt] }));
  },

  clearMeasurements: () => set({ points: [] }),

  checkMysterySize: (guessUm) => {
    const target = getSpecimenById('x').featureSizeUm; // 25 μm
    const relErr = Math.abs(guessUm - target) / target;
    if (relErr <= 0.08) {
      set({
        mysterySolved: true,
        mysteryFeedback: {
          status: 'correct',
          message: 'Saktë! Çdo mikropikë e «Mostrës X» ka diametër 25 μm!',
        },
      });
    } else {
      set({
        mysteryFeedback: {
          status: 'wrong',
          message:
            'Provo përsëri! Aktivizo «40×» (FOV = 100 μm) dhe krahaso diametrin e një pike me vijën e shkallës (20 μm).',
        },
      });
    }
  },
}));
