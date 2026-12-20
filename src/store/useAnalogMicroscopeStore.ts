import { create } from 'zustand';
import {
  ANALOG_OBJECTIVES,
  computeAnalogMicroscope,
  getAnalogSpecimenById,
} from '../physics/analogMicroscope';

export type AnalogScopeCameraPreset = 'overview' | 'eyepiece' | 'condenser' | 'top';

export interface AnalogScopePoint {
  id: string;
  specimenId: string;
  comboLabel: string; // e.g. "10× × 40×"
  totalMag: number;
  fovUm: number;
  irisPct: number;
  sharpnessPct: number;
}

interface AnalogMicroscopeStore {
  specimenId: string;
  objectiveIndex: 0 | 1 | 2 | 3;
  eyepieceIndex: 0 | 1 | 2;
  focusMm: number;
  irisPct: number; // 15..100 %
  lightPct: number; // 0..100 %
  stageXMm: number;
  stageYMm: number;
  showMicrometer: boolean;
  showLabels: boolean;
  showCalculations: boolean;
  explodeAmount: number;
  cameraPreset: AnalogScopeCameraPreset;
  cameraTrigger: number;

  points: AnalogScopePoint[];

  // Task flags
  achievedSharpFocus: boolean;
  changedEyepiece: boolean;
  adjustedIris: boolean;
  visitedHighMag: boolean;
  mysterySolved: boolean;
  mysteryFeedback: { status: 'idle' | 'correct' | 'wrong'; message: string };

  // Actions
  setSpecimenId: (id: string) => void;
  setObjectiveIndex: (idx: 0 | 1 | 2 | 3) => void;
  setEyepieceIndex: (idx: 0 | 1 | 2) => void;
  setFocusMm: (mm: number) => void;
  autoFocus: () => void;
  setIrisPct: (pct: number) => void;
  setLightPct: (pct: number) => void;
  setStageXMm: (x: number) => void;
  setStageYMm: (y: number) => void;
  centerStage: () => void;
  setShowMicrometer: (v: boolean) => void;
  setShowLabels: (v: boolean) => void;
  setShowCalculations: (v: boolean) => void;
  setExplodeAmount: (v: number) => void;
  setCameraPreset: (preset: AnalogScopeCameraPreset) => void;

  recordPoint: () => void;
  clearMeasurements: () => void;
  checkMysterySize: (guessUm: number) => void;
}

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

export const useAnalogMicroscopeStore = create<AnalogMicroscopeStore>((set, get) => ({
  specimenId: 'paramecium',
  objectiveIndex: 0,
  eyepieceIndex: 1, // 10× default
  focusMm: 2.15, // Start slightly defocused
  irisPct: 65,
  lightPct: 80,
  stageXMm: 0,
  stageYMm: 0,
  showMicrometer: true,
  showLabels: true,
  showCalculations: false,
  explodeAmount: 0,
  cameraPreset: 'overview',
  cameraTrigger: 0,

  points: [],

  achievedSharpFocus: false,
  changedEyepiece: false,
  adjustedIris: false,
  visitedHighMag: false,
  mysterySolved: false,
  mysteryFeedback: { status: 'idle', message: '' },

  setSpecimenId: (id) => set({ specimenId: id }),

  setObjectiveIndex: (idx) =>
    set((state) => {
      const obj = ANALOG_OBJECTIVES[idx];
      const clampedFocus = Math.max(obj.minSafeFocusMm, state.focusMm);
      const phys = computeAnalogMicroscope(
        state.specimenId,
        idx,
        state.eyepieceIndex,
        clampedFocus,
        state.irisPct,
        state.lightPct
      );
      return {
        objectiveIndex: idx,
        focusMm: clampedFocus,
        visitedHighMag: state.visitedHighMag || idx >= 2,
        achievedSharpFocus: state.achievedSharpFocus || phys.sharpnessPct >= 92,
      };
    }),

  setEyepieceIndex: (idx) =>
    set((state) => ({
      eyepieceIndex: idx,
      changedEyepiece: state.changedEyepiece || idx !== 1,
    })),

  setFocusMm: (mm) =>
    set((state) => {
      const obj = ANALOG_OBJECTIVES[state.objectiveIndex];
      const clamped = Math.round(clamp(mm, obj.minSafeFocusMm, 2.4) * 100) / 100;
      const phys = computeAnalogMicroscope(
        state.specimenId,
        state.objectiveIndex,
        state.eyepieceIndex,
        clamped,
        state.irisPct,
        state.lightPct
      );
      return {
        focusMm: clamped,
        achievedSharpFocus: state.achievedSharpFocus || phys.sharpnessPct >= 92,
      };
    }),

  autoFocus: () =>
    set((state) => {
      const obj = ANALOG_OBJECTIVES[state.objectiveIndex];
      return { focusMm: obj.optimalFocusMm, achievedSharpFocus: true };
    }),

  setIrisPct: (pct) =>
    set((state) => {
      const clamped = Math.round(clamp(pct, 15, 100) / 5) * 5;
      return {
        irisPct: clamped,
        adjustedIris: state.adjustedIris || Math.abs(clamped - 65) >= 20,
      };
    }),

  setLightPct: (pct) => set({ lightPct: Math.round(clamp(pct, 0, 100) / 5) * 5 }),
  setStageXMm: (x) => set({ stageXMm: Math.round(clamp(x, -1, 1) * 100) / 100 }),
  setStageYMm: (y) => set({ stageYMm: Math.round(clamp(y, -1, 1) * 100) / 100 }),
  centerStage: () => set({ stageXMm: 0, stageYMm: 0 }),
  setShowMicrometer: (v) => set({ showMicrometer: v }),
  setShowLabels: (v) => set({ showLabels: v }),
  setShowCalculations: (v) => set({ showCalculations: v }),
  setExplodeAmount: (v) => set({ explodeAmount: clamp(v, 0, 1) }),
  setCameraPreset: (preset) =>
    set((state) => ({ cameraPreset: preset, cameraTrigger: state.cameraTrigger + 1 })),

  recordPoint: () => {
    const s = get();
    const phys = computeAnalogMicroscope(
      s.specimenId,
      s.objectiveIndex,
      s.eyepieceIndex,
      s.focusMm,
      s.irisPct,
      s.lightPct
    );
    const pt: AnalogScopePoint = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      specimenId: s.specimenId,
      comboLabel: `${phys.eyepiece.label} × ${phys.objective.label}`,
      totalMag: phys.totalMag,
      fovUm: phys.fovUm,
      irisPct: s.irisPct,
      sharpnessPct: phys.sharpnessPct,
    };
    set((state) => ({ points: [...state.points, pt] }));
  },

  clearMeasurements: () => set({ points: [] }),

  checkMysterySize: (guessUm) => {
    const target = getAnalogSpecimenById('x').featureSizeUm; // 35 μm
    const relErr = Math.abs(guessUm - target) / target;
    if (relErr <= 0.08) {
      set({
        mysterySolved: true,
        mysteryFeedback: {
          status: 'correct',
          message: 'Saktë! Çdo mikro-unazë e «Mostrës X» ka diametër 35 μm!',
        },
      });
    } else {
      set({
        mysteryFeedback: {
          status: 'wrong',
          message:
            'Provo përsëri! Aktivizo «10×» (okular) dhe «40×» (objektiv) e numëro sa ndarje të mikrometrit mbulon unaza.',
        },
      });
    }
  },
}));
