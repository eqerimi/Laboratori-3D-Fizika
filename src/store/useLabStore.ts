import { create } from 'zustand';
import { computePhotoelectric } from '../physics/photoelectric';

export type CameraPreset = 'overview' | 'tube' | 'instruments' | 'top';

export interface IUPoint {
  id: string;
  materialId: string;
  wavelengthNm: number;
  intensityPct: number;
  voltageV: number;
  currentNa: number;
}

export interface U0Point {
  id: string;
  materialId: string;
  wavelengthNm: number;
  frequency1e14Hz: number;
  u0V: number;
}

interface LabStore {
  materialId: string;
  wavelengthNm: number;
  intensityPct: number;
  anodeVoltageV: number;
  showLabels: boolean;
  showCalculations: boolean;
  cameraPreset: CameraPreset;
  cameraTrigger: number;

  iuPoints: IUPoint[];
  u0Points: U0Point[];

  // Task tracking
  visitedMaterials: string[];
  testedHighIntensity: boolean;
  foundThreshold: boolean;
  velocityTaskSolved: boolean;
  velocityFeedback: { status: 'idle' | 'correct' | 'wrong'; message: string };

  // Actions
  setMaterialId: (id: string) => void;
  setWavelengthNm: (nm: number) => void;
  stepWavelength: (delta: number) => void;
  setIntensityPct: (pct: number) => void;
  setAnodeVoltageV: (v: number) => void;
  stepAnodeVoltage: (delta: number) => void;
  setShowLabels: (show: boolean) => void;
  setShowCalculations: (show: boolean) => void;
  setCameraPreset: (preset: CameraPreset) => void;

  recordIUPoint: () => void;
  recordU0Point: () => { ok: boolean; message?: string };
  clearMeasurements: () => void;
  checkVelocityAnswer: (inputKmS: number) => void;
}

const clamp = (val: number, min: number, max: number) => Math.min(max, Math.max(min, val));

export const useLabStore = create<LabStore>((set, get) => ({
  materialId: 'na',
  wavelengthNm: 400,
  intensityPct: 70,
  anodeVoltageV: 0,
  showLabels: true,
  showCalculations: false,
  cameraPreset: 'overview',
  cameraTrigger: 0,

  iuPoints: [],
  u0Points: [],

  visitedMaterials: ['na'],
  testedHighIntensity: false,
  foundThreshold: false,
  velocityTaskSolved: false,
  velocityFeedback: { status: 'idle', message: '' },

  setMaterialId: (id) =>
    set((state) => {
      const visited = state.visitedMaterials.includes(id)
        ? state.visitedMaterials
        : [...state.visitedMaterials, id];
      const phys = computePhotoelectric(id, state.wavelengthNm, state.intensityPct, state.anodeVoltageV);
      return {
        materialId: id,
        visitedMaterials: visited,
        foundThreshold:
          state.foundThreshold ||
          (state.intensityPct > 0 && state.anodeVoltageV >= 0 && !phys.emitsElectrons),
      };
    }),

  setWavelengthNm: (nm) =>
    set((state) => {
      const clamped = Math.round(clamp(nm, 150, 750));
      const phys = computePhotoelectric(state.materialId, clamped, state.intensityPct, state.anodeVoltageV);
      return {
        wavelengthNm: clamped,
        foundThreshold:
          state.foundThreshold ||
          (state.intensityPct > 0 && state.anodeVoltageV >= 0 && !phys.emitsElectrons),
      };
    }),

  stepWavelength: (delta) => {
    const curr = get().wavelengthNm;
    get().setWavelengthNm(curr + delta);
  },

  setIntensityPct: (pct) =>
    set((state) => {
      const clamped = Math.round(clamp(pct, 0, 100));
      const phys = computePhotoelectric(state.materialId, state.wavelengthNm, clamped, state.anodeVoltageV);
      return {
        intensityPct: clamped,
        testedHighIntensity: state.testedHighIntensity || (clamped >= 95 && phys.photocurrentNa > 0),
      };
    }),

  setAnodeVoltageV: (v) =>
    set((state) => {
      const clamped = Math.round(clamp(v, -5, 5) * 100) / 100;
      const phys = computePhotoelectric(state.materialId, state.wavelengthNm, state.intensityPct, clamped);
      return {
        anodeVoltageV: clamped,
        foundThreshold:
          state.foundThreshold ||
          (state.intensityPct > 0 && clamped >= 0 && !phys.emitsElectrons),
      };
    }),

  stepAnodeVoltage: (delta) => {
    const curr = get().anodeVoltageV;
    get().setAnodeVoltageV(curr + delta);
  },

  setShowLabels: (show) => set({ showLabels: show }),
  setShowCalculations: (show) => set({ showCalculations: show }),
  setCameraPreset: (preset) =>
    set((state) => ({ cameraPreset: preset, cameraTrigger: state.cameraTrigger + 1 })),

  recordIUPoint: () => {
    const s = get();
    const phys = computePhotoelectric(s.materialId, s.wavelengthNm, s.intensityPct, s.anodeVoltageV);
    const point: IUPoint = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      materialId: s.materialId,
      wavelengthNm: s.wavelengthNm,
      intensityPct: s.intensityPct,
      voltageV: s.anodeVoltageV,
      currentNa: Number(phys.photocurrentNa.toFixed(2)),
    };
    set((state) => ({ iuPoints: [...state.iuPoints, point] }));
  },

  recordU0Point: () => {
    const s = get();
    const phys = computePhotoelectric(s.materialId, s.wavelengthNm, s.intensityPct, s.anodeVoltageV);
    if (!phys.emitsElectrons) {
      return { ok: false, message: 'Së pari zgjidh një gjatësi vale ku dalin elektrone.' };
    }
    // Use |U| if user found stopping voltage near 0 nA, otherwise record exact stopping potential magnitude if they are close or record -U when U < 0
    const recordedU0 =
      s.anodeVoltageV < 0 && phys.photocurrentNa <= 2.0
        ? Math.abs(s.anodeVoltageV)
        : Number(phys.stoppingPotentialV.toFixed(2));

    const point: U0Point = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      materialId: s.materialId,
      wavelengthNm: s.wavelengthNm,
      frequency1e14Hz: Number(phys.frequency1e14Hz.toFixed(2)),
      u0V: Number(recordedU0.toFixed(2)),
    };
    set((state) => ({
      u0Points: [...state.u0Points, point],
    }));
    return { ok: true };
  },

  clearMeasurements: () => set({ iuPoints: [], u0Points: [] }),

  checkVelocityAnswer: (inputKmS) => {
    const s = get();
    const phys = computePhotoelectric(s.materialId, s.wavelengthNm, s.intensityPct, s.anodeVoltageV);
    if (!phys.emitsElectrons) {
      set({
        velocityFeedback: {
          status: 'wrong',
          message: 'Aktualisht nuk ka emetim elektronesh. Zvogëlo λ ose rrit intensitetin.',
        },
      });
      return;
    }
    const target = phys.maxVelocityKmS;
    const relError = Math.abs(inputKmS - target) / target;
    if (relError <= 0.05) {
      set({
        velocityTaskSolved: true,
        velocityFeedback: {
          status: 'correct',
          message: `Saktë! v_max ≈ ${target.toFixed(1).replace('.', ',')} km/s.`,
        },
      });
    } else {
      set({
        velocityFeedback: {
          status: 'wrong',
          message: `Provo përsëri (vlera e pritur për gjendjen aktuale është afër ${target.toFixed(0)} km/s).`,
        },
      });
    }
  },
}));
