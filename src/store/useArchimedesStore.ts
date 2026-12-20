import { create } from 'zustand';
import { computeArchimedes, getBodyById, getLiquidById } from '../physics/archimedes';

export type ArchimedesCameraPreset = 'overview' | 'dynamometer' | 'overflow' | 'top';

export interface ArchimedesPoint {
  id: string;
  bodyId: string;
  liquidId: string;
  liquidDensityGcm3: number;
  displacedVolumeCm3: number;
  buoyantForceN: number;
  apparentWeightN: number;
}

interface ArchimedesStore {
  bodyId: string;
  liquidId: string;
  volumeCm3: number; // 50..250 cm³
  loweringPct: number; // 0..100 %
  isReleased: boolean;
  showLabels: boolean;
  showVectors: boolean;
  showCalculations: boolean;
  cameraPreset: ArchimedesCameraPreset;
  cameraTrigger: number;

  points: ArchimedesPoint[];

  // Guided task progress
  verifiedFullSubmersionAlWater: boolean;
  submergedMetalBodiesInWater: string[];
  sawIceFloatInWater: boolean;
  sawIceSinkInAlcohol: boolean;
  mysterySolved: boolean;
  mysteryFeedback: { status: 'idle' | 'correct' | 'wrong'; message: string };

  // Actions
  setBodyId: (id: string) => void;
  setLiquidId: (id: string) => void;
  setVolumeCm3: (v: number) => void;
  stepVolumeCm3: (delta: number) => void;
  setLoweringPct: (pct: number) => void;
  stepLoweringPct: (delta: number) => void;
  toggleReleased: () => void;
  setShowLabels: (show: boolean) => void;
  setShowVectors: (show: boolean) => void;
  setShowCalculations: (show: boolean) => void;
  setCameraPreset: (preset: ArchimedesCameraPreset) => void;

  recordPoint: () => void;
  clearMeasurements: () => void;
  checkMysteryDensity: (guessGcm3: number) => void;
}

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

function updateTaskFlags(
  state: ArchimedesStore,
  next: Partial<{
    bodyId: string;
    liquidId: string;
    volumeCm3: number;
    loweringPct: number;
    isReleased: boolean;
  }>
) {
  const bodyId = next.bodyId ?? state.bodyId;
  const liquidId = next.liquidId ?? state.liquidId;
  const volumeCm3 = next.volumeCm3 ?? state.volumeCm3;
  const loweringPct = next.loweringPct ?? state.loweringPct;
  const isReleased = next.isReleased ?? state.isReleased;

  const phys = computeArchimedes(bodyId, liquidId, volumeCm3, loweringPct, isReleased);

  const fullAlWater =
    !isReleased && bodyId === 'al' && liquidId === 'water' && phys.submergedFraction >= 0.99;

  let submergedMetals = state.submergedMetalBodiesInWater;
  if (
    liquidId === 'water' &&
    phys.submergedFraction >= 0.99 &&
    (bodyId === 'al' || bodyId === 'fe' || bodyId === 'cu') &&
    !submergedMetals.includes(bodyId)
  ) {
    submergedMetals = [...submergedMetals, bodyId];
  }

  const iceFloatWater =
    state.sawIceFloatInWater ||
    (isReleased && bodyId === 'ice' && liquidId === 'water' && phys.behavior === 'floating_free');

  const iceSinkAlcohol =
    state.sawIceSinkInAlcohol ||
    (isReleased && bodyId === 'ice' && liquidId === 'alcohol' && phys.behavior === 'sunk_free');

  return {
    verifiedFullSubmersionAlWater: state.verifiedFullSubmersionAlWater || fullAlWater,
    submergedMetalBodiesInWater: submergedMetals,
    sawIceFloatInWater: iceFloatWater,
    sawIceSinkInAlcohol: iceSinkAlcohol,
  };
}

export const useArchimedesStore = create<ArchimedesStore>((set, get) => ({
  bodyId: 'al',
  liquidId: 'water',
  volumeCm3: 150,
  loweringPct: 50,
  isReleased: false,
  showLabels: true,
  showVectors: true,
  showCalculations: false,
  cameraPreset: 'overview',
  cameraTrigger: 0,

  points: [],

  verifiedFullSubmersionAlWater: false,
  submergedMetalBodiesInWater: [],
  sawIceFloatInWater: false,
  sawIceSinkInAlcohol: false,
  mysterySolved: false,
  mysteryFeedback: { status: 'idle', message: '' },

  setBodyId: (id) =>
    set((state) => ({
      bodyId: id,
      ...updateTaskFlags(state, { bodyId: id }),
    })),

  setLiquidId: (id) =>
    set((state) => ({
      liquidId: id,
      ...updateTaskFlags(state, { liquidId: id }),
    })),

  setVolumeCm3: (v) =>
    set((state) => {
      const clamped = Math.round(clamp(v, 50, 250) / 25) * 25;
      return {
        volumeCm3: clamped,
        ...updateTaskFlags(state, { volumeCm3: clamped }),
      };
    }),

  stepVolumeCm3: (delta) => {
    get().setVolumeCm3(get().volumeCm3 + delta);
  },

  setLoweringPct: (pct) =>
    set((state) => {
      const clamped = Math.round(clamp(pct, 0, 100) / 5) * 5;
      return {
        loweringPct: clamped,
        isReleased: false,
        ...updateTaskFlags(state, { loweringPct: clamped, isReleased: false }),
      };
    }),

  stepLoweringPct: (delta) => {
    get().setLoweringPct(get().loweringPct + delta);
  },

  toggleReleased: () =>
    set((state) => {
      const nextRel = !state.isReleased;
      return {
        isReleased: nextRel,
        ...updateTaskFlags(state, { isReleased: nextRel }),
      };
    }),

  setShowLabels: (show) => set({ showLabels: show }),
  setShowVectors: (show) => set({ showVectors: show }),
  setShowCalculations: (show) => set({ showCalculations: show }),
  setCameraPreset: (preset) =>
    set((state) => ({ cameraPreset: preset, cameraTrigger: state.cameraTrigger + 1 })),

  recordPoint: () => {
    const s = get();
    const liquid = getLiquidById(s.liquidId);
    const phys = computeArchimedes(
      s.bodyId,
      s.liquidId,
      s.volumeCm3,
      s.loweringPct,
      s.isReleased
    );
    const pt: ArchimedesPoint = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      bodyId: s.bodyId,
      liquidId: s.liquidId,
      liquidDensityGcm3: liquid.densityGcm3,
      displacedVolumeCm3: Number(phys.displacedVolumeCm3.toFixed(1)),
      buoyantForceN: Number(phys.buoyantForceN.toFixed(2)),
      apparentWeightN: Number(phys.apparentWeightN.toFixed(2)),
    };
    set((state) => ({ points: [...state.points, pt] }));
  },

  clearMeasurements: () => set({ points: [] }),

  checkMysteryDensity: (guessGcm3) => {
    const mystery = getBodyById('x');
    const target = mystery.densityGcm3; // 2.50 g/cm³
    const relErr = Math.abs(guessGcm3 - target) / target;
    if (relErr <= 0.04) {
      set({
        mysterySolved: true,
        mysteryFeedback: {
          status: 'correct',
          message: 'Saktë! Dendësia e «Trupit X» është 2,50 g/cm³ (Mermer / Kuarc).',
        },
      });
    } else {
      set({
        mysteryFeedback: {
          status: 'wrong',
          message:
            'Provo përsëri! Këshillë: mat peshën në ajër G₀ (kur zhytja = 0%) ose përdor ρ_X = m₀ / V.',
        },
      });
    }
  },
}));
