import { create } from 'zustand';
import { computeHooke, getSpringById } from '../physics/hooke';

export type HookeCameraPreset = 'overview' | 'scale' | 'spring' | 'top';

export interface HookePoint {
  id: string;
  springId: string;
  massG: number;
  forceN: number;
  extensionCm: number;
  totalLengthCm: number;
}

interface HookeStore {
  springId: string;
  massG: number; // 0..500 g
  pluckTrigger: number; // increments when user clicks "Tërhiq & Lësho"
  settleTrigger: number; // increments when user clicks "Qetëso sustën"
  showLabels: boolean;
  showVectors: boolean;
  showCalculations: boolean;
  cameraPreset: HookeCameraPreset;
  cameraTrigger: number;

  points: HookePoint[];

  // Guided task progress
  measuredZeroLoad: boolean;
  tested100gMedium: boolean;
  tested200gMedium: boolean;
  triggeredOscillation: boolean;
  testedParallelSprings: boolean;
  mysterySolved: boolean;
  mysteryFeedback: { status: 'idle' | 'correct' | 'wrong'; message: string };

  // Actions
  setSpringId: (id: string) => void;
  setMassG: (g: number) => void;
  stepMassG: (delta: number) => void;
  pluckSpring: () => void;
  settleSpring: () => void;
  setShowLabels: (show: boolean) => void;
  setShowVectors: (show: boolean) => void;
  setShowCalculations: (show: boolean) => void;
  setCameraPreset: (preset: HookeCameraPreset) => void;

  recordPoint: () => void;
  clearMeasurements: () => void;
  checkMysteryStiffness: (guessKNcm: number) => void;
}

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

function evalHookeTasks(
  state: HookeStore,
  next: Partial<{ springId: string; massG: number }>
) {
  const springId = next.springId ?? state.springId;
  const massG = next.massG ?? state.massG;

  return {
    measuredZeroLoad: state.measuredZeroLoad || massG === 0,
    tested100gMedium: state.tested100gMedium || (springId === 'medium' && massG === 100),
    tested200gMedium: state.tested200gMedium || (springId === 'medium' && massG === 200),
    testedParallelSprings:
      state.testedParallelSprings || (springId === 'parallel' && massG >= 100),
  };
}

export const useHookeStore = create<HookeStore>((set, get) => ({
  springId: 'medium',
  massG: 200,
  pluckTrigger: 0,
  settleTrigger: 0,
  showLabels: true,
  showVectors: true,
  showCalculations: false,
  cameraPreset: 'overview',
  cameraTrigger: 0,

  points: [],

  measuredZeroLoad: false,
  tested100gMedium: false,
  tested200gMedium: true, // initial state has medium + 200g; Task 2 requires visiting 100g as well
  triggeredOscillation: false,
  testedParallelSprings: false,
  mysterySolved: false,
  mysteryFeedback: { status: 'idle', message: '' },

  setSpringId: (id) =>
    set((state) => ({
      springId: id,
      ...evalHookeTasks(state, { springId: id }),
    })),

  setMassG: (g) =>
    set((state) => {
      const clamped = Math.round(clamp(g, 0, 500) / 25) * 25;
      return {
        massG: clamped,
        ...evalHookeTasks(state, { massG: clamped }),
      };
    }),

  stepMassG: (delta) => {
    get().setMassG(get().massG + delta);
  },

  pluckSpring: () =>
    set((state) => ({
      pluckTrigger: state.pluckTrigger + 1,
      triggeredOscillation: state.triggeredOscillation || state.massG >= 50,
    })),

  settleSpring: () =>
    set((state) => ({
      settleTrigger: state.settleTrigger + 1,
    })),

  setShowLabels: (show) => set({ showLabels: show }),
  setShowVectors: (show) => set({ showVectors: show }),
  setShowCalculations: (show) => set({ showCalculations: show }),
  setCameraPreset: (preset) =>
    set((state) => ({ cameraPreset: preset, cameraTrigger: state.cameraTrigger + 1 })),

  recordPoint: () => {
    const s = get();
    const phys = computeHooke(s.springId, s.massG);
    const pt: HookePoint = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      springId: s.springId,
      massG: s.massG,
      forceN: Number(phys.forceN.toFixed(2)),
      extensionCm: Number(phys.extensionCm.toFixed(2)),
      totalLengthCm: Number(phys.totalLengthCm.toFixed(2)),
    };
    set((state) => ({ points: [...state.points, pt] }));
  },

  clearMeasurements: () => set({ points: [] }),

  checkMysteryStiffness: (guessKNcm) => {
    const target = getSpringById('x').kNcm; // 0.40 N/cm
    const relErr = Math.abs(guessKNcm - target) / target;
    if (relErr <= 0.04) {
      set({
        mysterySolved: true,
        mysteryFeedback: {
          status: 'correct',
          message: 'Saktë! Koeficienti i elasticitetit të «Sustës X» është k = 0,40 N/cm.',
        },
      });
    } else {
      set({
        mysteryFeedback: {
          status: 'wrong',
          message:
            'Jo ende! Kujdes: përdor zgjatjen Δx = L − 12,0 cm (jo gjatësinë e plotë L) në formulën k = F / Δx.',
        },
      });
    }
  },
}));
