import { create } from 'zustand';
import {
  BARRIERS,
  computeInfraredRemote,
  type BarrierId,
  type IrMeasurement,
  type RemoteCommandId,
  type WavelengthId,
} from '../physics/infraredRemote';

export type IrCameraPreset = 'overview' | 'remote' | 'receiver' | 'top';

export interface IrTaskStatus {
  measuredBaseline: boolean;
  testedInverseSquare: boolean;
  testedAngle: boolean;
  testedPlasticIr: boolean;
  testedAluminum: boolean;
  solvedMystery: boolean;
}

interface InfraredRemoteStore {
  wavelengthId: WavelengthId;
  barrierId: BarrierId;
  commandId: RemoteCommandId;
  tvPoweredOn: boolean;
  tvVolume: number;
  tvChannel: number;
  tvMuted: boolean;
  distanceCm: number;
  angleDeg: number;
  powerPct: number;
  pulseSeq: number;
  showLabels: boolean;
  showBeam: boolean;
  showCalculations: boolean;
  cameraPreset: IrCameraPreset;
  cameraTrigger: number;
  measurements: IrMeasurement[];
  nextId: number;
  tasks: IrTaskStatus;
  mysteryGuess: string;
  mysteryFeedback: { correct: boolean; message: string } | null;

  setWavelengthId: (id: WavelengthId) => void;
  setBarrierId: (id: BarrierId) => void;
  setCommandId: (id: RemoteCommandId) => void;
  triggerPulse: () => void;
  setDistanceCm: (d: number) => void;
  setAngleDeg: (a: number) => void;
  setPowerPct: (p: number) => void;
  setShowLabels: (v: boolean) => void;
  setShowBeam: (v: boolean) => void;
  setShowCalculations: (v: boolean) => void;
  setCameraPreset: (p: IrCameraPreset) => void;
  recordMeasurement: () => void;
  clearMeasurements: () => void;
  setMysteryGuess: (v: string) => void;
  checkMysteryFilter: () => void;
  resetAll: () => void;
}

const INITIAL_TASKS: IrTaskStatus = {
  measuredBaseline: false,
  testedInverseSquare: false,
  testedAngle: false,
  testedPlasticIr: false,
  testedAluminum: false,
  solvedMystery: false,
};

export const useInfraredRemoteStore = create<InfraredRemoteStore>((set, get) => ({
  wavelengthId: 'ir940',
  barrierId: 'none',
  commandId: 'power',
  tvPoweredOn: true,
  tvVolume: 35,
  tvChannel: 1,
  tvMuted: false,
  distanceCm: 45,
  angleDeg: 0,
  powerPct: 100,
  pulseSeq: 0,
  showLabels: true,
  showBeam: true,
  showCalculations: false,
  cameraPreset: 'overview',
  cameraTrigger: 0,
  measurements: [],
  nextId: 1,
  tasks: INITIAL_TASKS,
  mysteryGuess: '',
  mysteryFeedback: null,

  setWavelengthId: (wavelengthId) => set({ wavelengthId }),

  setBarrierId: (barrierId) =>
    set((s) => ({
      barrierId,
      tasks: {
        ...s.tasks,
        testedPlasticIr: s.tasks.testedPlasticIr || barrierId === 'ir_acrylic',
        testedAluminum: s.tasks.testedAluminum || barrierId === 'aluminum',
      },
    })),

  setCommandId: (commandId) =>
    set((s) => {
      const phys = computeInfraredRemote(
        s.wavelengthId,
        s.barrierId,
        commandId,
        s.distanceCm,
        s.angleDeg,
        s.powerPct
      );
      if (!phys.tvDecoded) {
        return {
          commandId,
          pulseSeq: s.pulseSeq + 1,
        };
      }
      if (commandId === 'power') {
        return {
          commandId,
          pulseSeq: s.pulseSeq + 1,
          tvPoweredOn: !s.tvPoweredOn,
        };
      }
      if (!s.tvPoweredOn) {
        // Ignore volume/channel/mute while TV is in standby
        return {
          commandId,
          pulseSeq: s.pulseSeq + 1,
        };
      }
      if (commandId === 'vol_up') {
        return {
          commandId,
          pulseSeq: s.pulseSeq + 1,
          tvVolume: Math.min(100, s.tvVolume + 5),
          tvMuted: false,
        };
      }
      if (commandId === 'vol_down') {
        return {
          commandId,
          pulseSeq: s.pulseSeq + 1,
          tvVolume: Math.max(0, s.tvVolume - 5),
          tvMuted: false,
        };
      }
      if (commandId === 'ch_up') {
        return {
          commandId,
          pulseSeq: s.pulseSeq + 1,
          tvChannel: s.tvChannel >= 99 ? 1 : s.tvChannel + 1,
        };
      }
      if (commandId === 'mute') {
        return {
          commandId,
          pulseSeq: s.pulseSeq + 1,
          tvMuted: !s.tvMuted,
        };
      }
      return {
        commandId,
        pulseSeq: s.pulseSeq + 1,
      };
    }),

  triggerPulse: () => set((s) => ({ pulseSeq: s.pulseSeq + 1 })),

  setDistanceCm: (distanceCm) =>
    set((s) => ({
      distanceCm: Math.max(15, Math.min(120, distanceCm)),
      tasks: {
        ...s.tasks,
        testedInverseSquare:
          s.tasks.testedInverseSquare || (distanceCm >= 75 && s.barrierId === 'none'),
      },
    })),

  setAngleDeg: (angleDeg) =>
    set((s) => ({
      angleDeg: Math.max(-60, Math.min(60, angleDeg)),
      tasks: {
        ...s.tasks,
        testedAngle: s.tasks.testedAngle || Math.abs(angleDeg) >= 30,
      },
    })),

  setPowerPct: (powerPct) =>
    set({ powerPct: Math.max(25, Math.min(150, powerPct)) }),

  setShowLabels: (showLabels) => set({ showLabels }),
  setShowBeam: (showBeam) => set({ showBeam }),
  setShowCalculations: (showCalculations) => set({ showCalculations }),

  setCameraPreset: (cameraPreset) =>
    set((s) => ({ cameraPreset, cameraTrigger: s.cameraTrigger + 1 })),

  recordMeasurement: () => {
    const s = get();
    const phys = computeInfraredRemote(
      s.wavelengthId,
      s.barrierId,
      s.commandId,
      s.distanceCm,
      s.angleDeg,
      s.powerPct
    );
    const row: IrMeasurement = {
      id: s.nextId,
      distanceCm: s.distanceCm,
      angleDeg: s.angleDeg,
      barrierId: s.barrierId,
      wavelengthId: s.wavelengthId,
      irradianceMwM2: phys.measuredIrradianceMwM2,
      freeSpaceMwM2: phys.freeSpaceIrradianceMwM2,
      transmittancePct: phys.transmittance * 100,
    };
    const nextMeas = [...s.measurements, row];
    const hasAirAtTwoDistances =
      nextMeas.filter((m) => m.barrierId === 'none' && Math.abs(m.angleDeg) < 5).length >= 2;
    set({
      measurements: nextMeas,
      nextId: s.nextId + 1,
      tasks: {
        ...s.tasks,
        measuredBaseline:
          s.tasks.measuredBaseline || (s.barrierId === 'none' && Math.abs(s.angleDeg) < 5),
        testedInverseSquare: s.tasks.testedInverseSquare || hasAirAtTwoDistances,
      },
    });
  },

  clearMeasurements: () => set({ measurements: [], nextId: 1 }),

  setMysteryGuess: (mysteryGuess) => set({ mysteryGuess, mysteryFeedback: null }),

  checkMysteryFilter: () => {
    const s = get();
    const cleaned = s.mysteryGuess.replace(',', '.').trim();
    const val = Number.parseFloat(cleaned);
    if (!Number.isFinite(val)) {
      set({
        mysteryFeedback: {
          correct: false,
          message: 'Shkruaj një vlerë numerike për tejdukshmërinë (në %).',
        },
      });
      return;
    }
    const mystery = BARRIERS.find((b) => b.id === 'mystery')!;
    const expectedPct = mystery.irTransmittance * 100; // 42%
    const diff = Math.abs(val - expectedPct);
    if (diff <= 4) {
      set({
        tasks: { ...s.tasks, solvedMystery: true },
        mysteryFeedback: {
          correct: true,
          message: `Saktë! Filtri X ka tejdukshmëri IR T ≈ ${expectedPct.toFixed(0)}% (matja jote: ${val.toFixed(1)}%).`,
        },
      });
    } else {
      set({
        mysteryFeedback: {
          correct: false,
          message: `Jo ende (${val.toFixed(1)}%). Këshillë: mat E₀ në ajër, vendos ? Filtri X, mat E dhe llogarit T = (E / E₀) × 100%.`,
        },
      });
    }
  },

  resetAll: () =>
    set({
      wavelengthId: 'ir940',
      barrierId: 'none',
      commandId: 'power',
      tvPoweredOn: true,
      tvVolume: 35,
      tvChannel: 1,
      tvMuted: false,
      distanceCm: 45,
      angleDeg: 0,
      powerPct: 100,
      pulseSeq: 0,
      measurements: [],
      nextId: 1,
      tasks: INITIAL_TASKS,
      mysteryGuess: '',
      mysteryFeedback: null,
    }),
}));
