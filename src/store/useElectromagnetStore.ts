import { create } from 'zustand';
import { computeElectromagnet } from '../physics/electromagnet';

export type EmCameraPreset = 'overview' | 'coil' | 'compass' | 'instruments' | 'top';

export interface BIPoint {
  id: string;
  coreId: string;
  turns: number;
  currentA: number;
  fieldMt: number;
}

export interface BNPoint {
  id: string;
  coreId: string;
  currentA: number;
  turns: number;
  fieldMt: number;
}

interface ElectromagnetStore {
  coreId: string;
  turns: number;
  currentA: number;
  polarity: 1 | -1;
  showLabels: boolean;
  showFieldLines: boolean;
  showCalculations: boolean;
  cameraPreset: EmCameraPreset;
  cameraTrigger: number;

  biPoints: BIPoint[];
  bnPoints: BNPoint[];

  // Guided task progress
  liftedSixWithIron: boolean;
  visitedCores: string[];
  flippedPolarity: boolean;
  mysterySolved: boolean;
  mysteryFeedback: { status: 'idle' | 'correct' | 'wrong'; message: string };

  // Actions
  setCoreId: (id: string) => void;
  setTurns: (n: number) => void;
  stepTurns: (delta: number) => void;
  setCurrentA: (i: number) => void;
  stepCurrentA: (delta: number) => void;
  togglePolarity: () => void;
  setShowLabels: (show: boolean) => void;
  setShowFieldLines: (show: boolean) => void;
  setShowCalculations: (show: boolean) => void;
  setCameraPreset: (preset: EmCameraPreset) => void;

  recordBIPoint: () => void;
  recordBNPoint: () => void;
  clearMeasurements: () => void;
  checkMysteryPrediction: (predictedMt: number) => void;
}

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

export const useElectromagnetStore = create<ElectromagnetStore>((set, get) => ({
  coreId: 'fe',
  turns: 30,
  currentA: 2.0,
  polarity: 1,
  showLabels: true,
  showFieldLines: true,
  showCalculations: false,
  cameraPreset: 'overview',
  cameraTrigger: 0,

  biPoints: [],
  bnPoints: [],

  liftedSixWithIron: false,
  visitedCores: ['fe'],
  flippedPolarity: false,
  mysterySolved: false,
  mysteryFeedback: { status: 'idle', message: '' },

  setCoreId: (id) =>
    set((state) => {
      const visited = state.visitedCores.includes(id)
        ? state.visitedCores
        : [...state.visitedCores, id];
      const em = computeElectromagnet(id, state.turns, state.currentA, state.polarity);
      return {
        coreId: id,
        visitedCores: visited,
        liftedSixWithIron:
          state.liftedSixWithIron || (id === 'fe' && em.clipsLifted >= 8),
      };
    }),

  setTurns: (n) =>
    set((state) => {
      const clamped = Math.round(clamp(n, 10, 100) / 10) * 10;
      const em = computeElectromagnet(state.coreId, clamped, state.currentA, state.polarity);
      return {
        turns: clamped,
        liftedSixWithIron:
          state.liftedSixWithIron || (state.coreId === 'fe' && em.clipsLifted >= 8),
      };
    }),

  stepTurns: (delta) => {
    get().setTurns(get().turns + delta);
  },

  setCurrentA: (i) =>
    set((state) => {
      const clamped = Math.round(clamp(i, 0, 5) * 10) / 10;
      const em = computeElectromagnet(state.coreId, state.turns, clamped, state.polarity);
      return {
        currentA: clamped,
        liftedSixWithIron:
          state.liftedSixWithIron || (state.coreId === 'fe' && em.clipsLifted >= 8),
      };
    }),

  stepCurrentA: (delta) => {
    get().setCurrentA(get().currentA + delta);
  },

  togglePolarity: () =>
    set((state) => ({
      polarity: state.polarity === 1 ? -1 : 1,
      flippedPolarity: state.currentA > 0 ? true : state.flippedPolarity,
    })),

  setShowLabels: (show) => set({ showLabels: show }),
  setShowFieldLines: (show) => set({ showFieldLines: show }),
  setShowCalculations: (show) => set({ showCalculations: show }),
  setCameraPreset: (preset) =>
    set((state) => ({ cameraPreset: preset, cameraTrigger: state.cameraTrigger + 1 })),

  recordBIPoint: () => {
    const s = get();
    const em = computeElectromagnet(s.coreId, s.turns, s.currentA, s.polarity);
    const pt: BIPoint = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      coreId: s.coreId,
      turns: s.turns,
      currentA: s.currentA,
      fieldMt: Number(em.magneticFieldMt.toFixed(2)),
    };
    set((state) => ({ biPoints: [...state.biPoints, pt] }));
  },

  recordBNPoint: () => {
    const s = get();
    const em = computeElectromagnet(s.coreId, s.turns, s.currentA, s.polarity);
    const pt: BNPoint = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      coreId: s.coreId,
      currentA: s.currentA,
      turns: s.turns,
      fieldMt: Number(em.magneticFieldMt.toFixed(2)),
    };
    set((state) => ({ bnPoints: [...state.bnPoints, pt] }));
  },

  clearMeasurements: () => set({ biPoints: [], bnPoints: [] }),

  checkMysteryPrediction: (predictedMt) => {
    // Target for Bërthama X (k = 0.065) at N = 50, I = 4.0 A => B = 13.0 mT
    const target = 0.065 * 50 * 4.0; // 13.0 mT
    const relErr = Math.abs(predictedMt - target) / target;
    if (relErr <= 0.05) {
      set({
        mysterySolved: true,
        mysteryFeedback: {
          status: 'correct',
          message: 'Saktë! Për Bërthamën X me N = 50 dhe I = 4,0 A, B = 13,00 mT (dyfishi i 6,50 mT).',
        },
      });
    } else {
      set({
        mysteryFeedback: {
          status: 'wrong',
          message:
            'Provo përsëri! Këshillë: mat B për «? Bërthama X» me N = 50 dhe I = 2,0 A, pastaj dyfishoje vlerën.',
        },
      });
    }
  },
}));
