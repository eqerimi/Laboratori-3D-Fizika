import { create } from 'zustand';
import { computeLever, MYSTERY_PACKAGE_MASS_G } from '../physics/lever';

export type LeverCameraPreset = 'overview' | 'fulcrum' | 'weights' | 'top';

export interface LeverMeasurementPoint {
  id: string;
  leftForceN: number;
  leftArmCm: number;
  rightForceN: number;
  rightArmCm: number;
  leftMomentNcm: number;
  rightMomentNcm: number;
  isBalanced: boolean;
}

interface LeverStore {
  leftMassG: number; // 50..500 g
  useMysteryMass: boolean; // ? Pakoja X (350 g)
  leftArmCm: number; // 5..50 cm
  rightMassG: number; // 25..500 g
  rightArmCm: number; // 5..50 cm
  isLocked: boolean;
  showLabels: boolean;
  showVectors: boolean;
  showCalculations: boolean;
  cameraPreset: LeverCameraPreset;
  cameraTrigger: number;

  points: LeverMeasurementPoint[];

  // Guided task flags
  solvedSymmetricBalance: boolean;
  solvedHeavyLift: boolean;
  usedLockAndBalanced: boolean;
  editedWhileLocked: boolean;
  achievedHighMA: boolean;
  mysterySolved: boolean;
  mysteryFeedback: { status: 'idle' | 'correct' | 'wrong'; message: string };

  // Actions
  setLeftMassG: (g: number) => void;
  stepLeftMassG: (delta: number) => void;
  setUseMysteryMass: (use: boolean) => void;
  setLeftArmCm: (cm: number) => void;
  stepLeftArmCm: (delta: number) => void;
  setRightMassG: (g: number) => void;
  stepRightMassG: (delta: number) => void;
  setRightArmCm: (cm: number) => void;
  stepRightArmCm: (delta: number) => void;
  toggleLock: () => void;
  setShowLabels: (show: boolean) => void;
  setShowVectors: (show: boolean) => void;
  setShowCalculations: (show: boolean) => void;
  setCameraPreset: (preset: LeverCameraPreset) => void;

  recordEquilibriumPoint: () => { ok: boolean; message?: string };
  clearMeasurements: () => void;
  checkMysteryMass: (guessG: number) => void;
}

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

function evaluateTaskFlags(
  state: LeverStore,
  next: Partial<{
    leftMassG: number;
    useMysteryMass: boolean;
    leftArmCm: number;
    rightMassG: number;
    rightArmCm: number;
    isLocked: boolean;
    editedWhileLocked: boolean;
  }>
) {
  const leftMassG = next.leftMassG ?? state.leftMassG;
  const useMysteryMass = next.useMysteryMass ?? state.useMysteryMass;
  const leftArmCm = next.leftArmCm ?? state.leftArmCm;
  const rightMassG = next.rightMassG ?? state.rightMassG;
  const rightArmCm = next.rightArmCm ?? state.rightArmCm;
  const isLocked = next.isLocked ?? state.isLocked;
  const editedWhileLocked = next.editedWhileLocked ?? state.editedWhileLocked;

  const phys = computeLever(
    leftMassG,
    useMysteryMass,
    leftArmCm,
    rightMassG,
    rightArmCm,
    isLocked
  );

  const unlockedBalanced = !isLocked && phys.isBalanced;

  return {
    solvedSymmetricBalance:
      state.solvedSymmetricBalance ||
      (unlockedBalanced &&
        !useMysteryMass &&
        leftMassG === 200 &&
        leftArmCm === 25 &&
        rightMassG === 200 &&
        rightArmCm === 25),
    solvedHeavyLift:
      state.solvedHeavyLift ||
      (unlockedBalanced &&
        !useMysteryMass &&
        leftMassG === 400 &&
        leftArmCm === 10 &&
        rightMassG === 100 &&
        rightArmCm === 40),
    achievedHighMA:
      state.achievedHighMA || (unlockedBalanced && phys.mechanicalAdvantage >= 4 - 1e-6),
    usedLockAndBalanced:
      state.usedLockAndBalanced || (unlockedBalanced && editedWhileLocked),
  };
}

export const useLeverStore = create<LeverStore>((set, get) => ({
  // Start slightly unbalanced (200g at 20cm vs 100g at 30cm) so the student immediately sees the tilt and balances it!
  leftMassG: 200,
  useMysteryMass: false,
  leftArmCm: 20,
  rightMassG: 100,
  rightArmCm: 30,
  isLocked: false,
  showLabels: true,
  showVectors: true,
  showCalculations: false,
  cameraPreset: 'overview',
  cameraTrigger: 0,

  points: [],

  solvedSymmetricBalance: false,
  solvedHeavyLift: false,
  usedLockAndBalanced: false,
  editedWhileLocked: false,
  achievedHighMA: false,
  mysterySolved: false,
  mysteryFeedback: { status: 'idle', message: '' },

  setLeftMassG: (g) =>
    set((state) => {
      const clamped = Math.round(clamp(g, 50, 500) / 25) * 25;
      const edited = state.isLocked ? true : state.editedWhileLocked;
      return {
        leftMassG: clamped,
        useMysteryMass: false,
        editedWhileLocked: edited,
        ...evaluateTaskFlags(state, {
          leftMassG: clamped,
          useMysteryMass: false,
          editedWhileLocked: edited,
        }),
      };
    }),

  stepLeftMassG: (delta) => {
    get().setLeftMassG(get().leftMassG + delta);
  },

  setUseMysteryMass: (use) =>
    set((state) => {
      const edited = state.isLocked ? true : state.editedWhileLocked;
      return {
        useMysteryMass: use,
        editedWhileLocked: edited,
        ...evaluateTaskFlags(state, { useMysteryMass: use, editedWhileLocked: edited }),
      };
    }),

  setLeftArmCm: (cm) =>
    set((state) => {
      const clamped = Math.round(clamp(cm, 5, 50) / 5) * 5;
      const edited = state.isLocked ? true : state.editedWhileLocked;
      return {
        leftArmCm: clamped,
        editedWhileLocked: edited,
        ...evaluateTaskFlags(state, { leftArmCm: clamped, editedWhileLocked: edited }),
      };
    }),

  stepLeftArmCm: (delta) => {
    get().setLeftArmCm(get().leftArmCm + delta);
  },

  setRightMassG: (g) =>
    set((state) => {
      const clamped = Math.round(clamp(g, 25, 500) / 25) * 25;
      const edited = state.isLocked ? true : state.editedWhileLocked;
      return {
        rightMassG: clamped,
        editedWhileLocked: edited,
        ...evaluateTaskFlags(state, { rightMassG: clamped, editedWhileLocked: edited }),
      };
    }),

  stepRightMassG: (delta) => {
    get().setRightMassG(get().rightMassG + delta);
  },

  setRightArmCm: (cm) =>
    set((state) => {
      const clamped = Math.round(clamp(cm, 5, 50) / 5) * 5;
      const edited = state.isLocked ? true : state.editedWhileLocked;
      return {
        rightArmCm: clamped,
        editedWhileLocked: edited,
        ...evaluateTaskFlags(state, { rightArmCm: clamped, editedWhileLocked: edited }),
      };
    }),

  stepRightArmCm: (delta) => {
    get().setRightArmCm(get().rightArmCm + delta);
  },

  toggleLock: () =>
    set((state) => {
      const nextLock = !state.isLocked;
      const flags = evaluateTaskFlags(state, { isLocked: nextLock });
      return {
        isLocked: nextLock,
        editedWhileLocked: nextLock ? false : state.editedWhileLocked,
        ...flags,
      };
    }),

  setShowLabels: (show) => set({ showLabels: show }),
  setShowVectors: (show) => set({ showVectors: show }),
  setShowCalculations: (show) => set({ showCalculations: show }),
  setCameraPreset: (preset) =>
    set((state) => ({ cameraPreset: preset, cameraTrigger: state.cameraTrigger + 1 })),

  recordEquilibriumPoint: () => {
    const s = get();
    const phys = computeLever(
      s.leftMassG,
      s.useMysteryMass,
      s.leftArmCm,
      s.rightMassG,
      s.rightArmCm,
      s.isLocked
    );
    if (s.isLocked) {
      return {
        ok: false,
        message: 'Liro shufrën së pari që të verifikosh nëse lozi është vërtet në ekuilibër!',
      };
    }
    if (!phys.isBalanced) {
      return {
        ok: false,
        message: 'Lozi nuk është ende në ekuilibër (M₁ ≠ M₂). Balanco shufrën para se ta shënosh!',
      };
    }

    const pt: LeverMeasurementPoint = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      leftForceN: Number(phys.leftForceN.toFixed(2)),
      leftArmCm: s.leftArmCm,
      rightForceN: Number(phys.rightForceN.toFixed(2)),
      rightArmCm: s.rightArmCm,
      leftMomentNcm: Number(phys.leftMomentNcm.toFixed(1)),
      rightMomentNcm: Number(phys.rightMomentNcm.toFixed(1)),
      isBalanced: true,
    };
    set((state) => ({ points: [...state.points, pt] }));
    return { ok: true };
  },

  clearMeasurements: () => set({ points: [] }),

  checkMysteryMass: (guessG) => {
    const target = MYSTERY_PACKAGE_MASS_G; // 350 g
    const relErr = Math.abs(guessG - target) / target;
    if (relErr <= 0.03) {
      set({
        mysterySolved: true,
        mysteryFeedback: {
          status: 'correct',
          message: `Saktë! Masa e «Pakos X» është ${target} g (pesha 3,50 N).`,
        },
      });
    } else {
      set({
        mysteryFeedback: {
          status: 'wrong',
          message:
            'Jo ende! Vare «? Pakon X» në të majtë, balanco lozin dhe zbato m₁ · d₁ = m₂ · d₂.',
        },
      });
    }
  },
}));
