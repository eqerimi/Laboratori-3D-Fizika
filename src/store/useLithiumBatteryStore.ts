import { create } from 'zustand';
import {
  AMBIENT_TEMP_C,
  computeBatteryTelemetry,
  stepBatterySim,
  type BatteryMode,
  type ChargeCurrentOption,
  type LoadKind,
} from '../physics/lithiumBattery';

export type BatteryCameraPreset = 'overview' | 'pcb' | 'cell' | 'top';

export interface BatteryHistoryPoint {
  h: number;
  v: number;
  i: number;
}

export interface BatteryTasks {
  sawCcToCv: boolean;
  chargedFullBlueLed: boolean;
  dischargedMotorUvlo: boolean;
  shortWithProtection: boolean;
  shortWithoutProtection: boolean;
}

const INITIAL_TASKS: BatteryTasks = {
  sawCcToCv: false,
  chargedFullBlueLed: false,
  dischargedMotorUvlo: false,
  shortWithProtection: false,
  shortWithoutProtection: false,
};

interface LithiumBatteryStore {
  mode: BatteryMode;
  chargeMa: ChargeCurrentOption;
  loadKind: LoadKind;
  protectionEnabled: boolean;
  timeScale: number;

  // Dynamic simulation state
  soc: number;
  tempC: number;
  simHours: number;
  protectionTripped: 'none' | 'uvlo' | 'ocp';
  history: BatteryHistoryPoint[];

  // UI & Camera
  showLabels: boolean;
  showCalculations: boolean;
  cameraPreset: BatteryCameraPreset;
  cameraTrigger: number;
  tasks: BatteryTasks;

  setMode: (mode: BatteryMode) => void;
  setChargeMa: (ma: ChargeCurrentOption) => void;
  setLoadKind: (load: LoadKind) => void;
  setProtectionEnabled: (v: boolean) => void;
  setTimeScale: (scale: number) => void;
  setShowLabels: (v: boolean) => void;
  setShowCalculations: (v: boolean) => void;
  setCameraPreset: (p: BatteryCameraPreset) => void;
  advanceSim: (realDtSec: number) => void;
  resetAll: () => void;
}

export const useLithiumBatteryStore = create<LithiumBatteryStore>((set) => ({
  mode: 'idle',
  chargeMa: 1000,
  loadKind: 'lamp',
  protectionEnabled: true,
  timeScale: 900,

  soc: 0.2, // Start at 20% like KREN lab (3.62 V)
  tempC: AMBIENT_TEMP_C,
  simHours: 0,
  protectionTripped: 'none',
  history: [{ h: 0, v: 3.44, i: 0 }],

  showLabels: true,
  showCalculations: false,
  cameraPreset: 'overview',
  cameraTrigger: 0,
  tasks: INITIAL_TASKS,

  setMode: (mode) =>
    set((s) => ({
      mode,
      protectionTripped: mode === 'charge' ? 'none' : s.protectionTripped,
    })),

  setChargeMa: (chargeMa) => set({ chargeMa }),

  setLoadKind: (loadKind) =>
    set((s) => ({
      loadKind,
      protectionTripped: loadKind === 'short' && s.protectionEnabled ? 'ocp' : 'none',
    })),

  setProtectionEnabled: (protectionEnabled) =>
    set({
      protectionEnabled,
      protectionTripped: 'none',
    }),

  setTimeScale: (timeScale) => set({ timeScale }),
  setShowLabels: (showLabels) => set({ showLabels }),
  setShowCalculations: (showCalculations) => set({ showCalculations }),
  setCameraPreset: (cameraPreset) =>
    set((s) => ({ cameraPreset, cameraTrigger: s.cameraTrigger + 1 })),

  advanceSim: (realDtSec) =>
    set((s) => {
      const clampedDt = Math.min(realDtSec, 0.05);
      // Use gentler real-time step for short-circuit heating so students see the spike cleanly
      const effectiveScale =
        s.mode === 'discharge' && s.loadKind === 'short' && !s.protectionEnabled
          ? 240
          : s.timeScale;
      const simDtSec = clampedDt * effectiveScale;

      const next = stepBatterySim(
        {
          soc: s.soc,
          tempC: s.tempC,
          simHours: s.simHours,
          protectionTripped: s.protectionTripped,
        },
        s.mode,
        s.chargeMa,
        s.loadKind,
        s.protectionEnabled,
        simDtSec
      );

      const tel = computeBatteryTelemetry(
        s.mode,
        s.chargeMa,
        s.loadKind,
        s.protectionEnabled,
        next
      );

      const last = s.history[s.history.length - 1];
      let nextHistory = s.history;
      if (!last || next.simHours - last.h >= 0.04) {
        nextHistory = [
          ...s.history.slice(-140),
          { h: next.simHours, v: tel.terminalV, i: tel.absCurrentA },
        ];
      }

      const nextTasks: BatteryTasks = {
        sawCcToCv: s.tasks.sawCcToCv || tel.phase === 'cv',
        chargedFullBlueLed: s.tasks.chargedFullBlueLed || tel.phase === 'full',
        dischargedMotorUvlo:
          s.tasks.dischargedMotorUvlo ||
          (s.loadKind === 'motor' && tel.phase === 'uvlo_trip'),
        shortWithProtection:
          s.tasks.shortWithProtection ||
          (s.mode === 'discharge' &&
            s.loadKind === 'short' &&
            s.protectionEnabled &&
            tel.phase === 'ocp_trip'),
        shortWithoutProtection:
          s.tasks.shortWithoutProtection ||
          (s.mode === 'discharge' &&
            s.loadKind === 'short' &&
            !s.protectionEnabled &&
            next.tempC >= 70),
      };

      return {
        soc: next.soc,
        tempC: next.tempC,
        simHours: next.simHours,
        protectionTripped: next.protectionTripped,
        history: nextHistory,
        tasks: nextTasks,
      };
    }),

  resetAll: () =>
    set({
      mode: 'idle',
      chargeMa: 1000,
      loadKind: 'lamp',
      protectionEnabled: true,
      timeScale: 900,
      soc: 0.2,
      tempC: AMBIENT_TEMP_C,
      simHours: 0,
      protectionTripped: 'none',
      history: [{ h: 0, v: 3.44, i: 0 }],
      tasks: INITIAL_TASKS,
    }),
}));
