export type BatteryMode = 'idle' | 'charge' | 'discharge';

export type ChargeCurrentOption = 250 | 580 | 1000;

export type LoadKind = 'lamp' | 'motor' | 'short';

export const CELL_CAPACITY_MAH = 3000;
export const CELL_CAPACITY_AS = (CELL_CAPACITY_MAH / 1000) * 3600; // 10,800 C
export const CELL_R_INT_OHM = 0.15;
export const USB_VOLTAGE_V = 5.0;
export const FULL_VOLTAGE_V = 4.2;
export const PRECHARGE_THRESHOLD_V = 2.9;
export const PRECHARGE_CURRENT_A = 0.1;
export const CHARGE_CUTOFF_A = 0.1;
export const UVLO_CUTOFF_V = 2.5;
export const OCP_CUTOFF_A = 3.0;
export const AMBIENT_TEMP_C = 25.0;

export interface RprogSpec {
  currentMa: ChargeCurrentOption;
  label: string;
  resistorLabel: string;
  resistorOhm: number;
}

export const RPROG_OPTIONS: RprogSpec[] = [
  { currentMa: 250, label: '250 mA', resistorLabel: '5 kΩ', resistorOhm: 5000 },
  { currentMa: 580, label: '580 mA', resistorLabel: '2 kΩ', resistorOhm: 2000 },
  { currentMa: 1000, label: '1 000 mA', resistorLabel: '1,2 kΩ', resistorOhm: 1200 },
];

export interface LoadSpec {
  id: LoadKind;
  name: string;
  shortLabel: string;
  resistanceOhm: number;
  description: string;
}

export const LOAD_OPTIONS: LoadSpec[] = [
  {
    id: 'lamp',
    name: 'Llamba (0,3 A)',
    shortLabel: 'Llamba',
    resistanceOhm: 12.0,
    description: 'Ngarkesë rezistive 12 Ω (~0,30 A). Rrezik i ulët ngrohjeje.',
  },
  {
    id: 'motor',
    name: 'Motori (1 A)',
    shortLabel: 'Motori',
    resistanceOhm: 3.5,
    description: 'Motor DC 3,5 Ω (~1,01 A). E shkarkon qelizën ~3 herë më shpejt.',
  },
  {
    id: 'short',
    name: 'Lidhje e shkurtër',
    shortLabel: 'Qark i shkurtër',
    resistanceOhm: 0.02,
    description: 'Tel 0,02 Ω! Vetëm në simulim — pa mbrojtje shkon mbi 20 A dhe > 100 °C.',
  },
];

export function getLoadSpec(id: LoadKind): LoadSpec {
  return LOAD_OPTIONS.find((l) => l.id === id) ?? LOAD_OPTIONS[0];
}

/** Realistic 18650 Li-ion Open-Circuit Voltage (OCV) curve as a function of SoC [0..1] */
export function socToOcv(soc: number): number {
  const s = Math.max(0, Math.min(1, soc));
  if (s < 0.08) {
    return 2.4 + (s / 0.08) * 0.9; // Steep knee from 2.4V to 3.3V
  }
  if (s < 0.85) {
    return 3.3 + ((s - 0.08) / 0.77) * 0.72; // Plateau 3.3V -> 4.02V
  }
  return 4.02 + ((s - 0.85) / 0.15) * 0.18; // Top knee 4.02V -> 4.20V
}

export type ChargePhase =
  | 'idle'
  | 'precharge'
  | 'cc'
  | 'cv'
  | 'full'
  | 'discharging'
  | 'uvlo_trip'
  | 'ocp_trip'
  | 'thermal_warning';

export interface BatteryTelemetry {
  ocvV: number;
  terminalV: number;
  currentA: number; // Positive when charging, negative when discharging
  absCurrentA: number;
  phase: ChargePhase;
  statusLabel: string;
  chipPowerW: number;
  internalHeatW: number;
  efficiencyPct: number;
  cRate: number;
  ledRedOn: boolean;
  ledBlueOn: boolean;
}

export interface BatterySimState {
  soc: number; // 0..1
  tempC: number;
  simHours: number;
  protectionTripped: 'none' | 'uvlo' | 'ocp';
}

export function computeBatteryTelemetry(
  mode: BatteryMode,
  chargeMa: ChargeCurrentOption,
  loadKind: LoadKind,
  protectionEnabled: boolean,
  sim: BatterySimState
): BatteryTelemetry {
  const ocvV = socToOcv(sim.soc);
  const targetChargeA = chargeMa / 1000;
  const load = getLoadSpec(loadKind);

  if (mode === 'idle') {
    return {
      ocvV,
      terminalV: ocvV,
      currentA: 0,
      absCurrentA: 0,
      phase: 'idle',
      statusLabel: 'në pushim',
      chipPowerW: 0,
      internalHeatW: 0,
      efficiencyPct: 0,
      cRate: 0,
      ledRedOn: false,
      ledBlueOn: false,
    };
  }

  if (mode === 'charge') {
    if (sim.soc >= 0.999) {
      return {
        ocvV: FULL_VOLTAGE_V,
        terminalV: FULL_VOLTAGE_V,
        currentA: 0,
        absCurrentA: 0,
        phase: 'full',
        statusLabel: 'e mbushur plot (LED blu)',
        chipPowerW: 0,
        internalHeatW: 0,
        efficiencyPct: 0,
        cRate: 0,
        ledRedOn: false,
        ledBlueOn: true,
      };
    }

    // Precharge phase below 2.9 V
    if (ocvV < PRECHARGE_THRESHOLD_V) {
      const i = PRECHARGE_CURRENT_A;
      const vTerm = Math.min(FULL_VOLTAGE_V, ocvV + i * CELL_R_INT_OHM);
      return {
        ocvV,
        terminalV: vTerm,
        currentA: i,
        absCurrentA: i,
        phase: 'precharge',
        statusLabel: 'parakarikim (100 mA)',
        chipPowerW: (USB_VOLTAGE_V - vTerm) * i,
        internalHeatW: i * i * CELL_R_INT_OHM,
        efficiencyPct: (vTerm / USB_VOLTAGE_V) * 100,
        cRate: i / (CELL_CAPACITY_MAH / 1000),
        ledRedOn: true,
        ledBlueOn: false,
      };
    }

    // Check if CC current would exceed 4.2 V terminal voltage
    const vAtCC = ocvV + targetChargeA * CELL_R_INT_OHM;
    if (vAtCC < FULL_VOLTAGE_V) {
      const i = targetChargeA;
      const vTerm = vAtCC;
      return {
        ocvV,
        terminalV: vTerm,
        currentA: i,
        absCurrentA: i,
        phase: 'cc',
        statusLabel: 'karikim CC (rrymë konstante)',
        chipPowerW: (USB_VOLTAGE_V - vTerm) * i,
        internalHeatW: i * i * CELL_R_INT_OHM,
        efficiencyPct: (vTerm / USB_VOLTAGE_V) * 100,
        cRate: i / (CELL_CAPACITY_MAH / 1000),
        ledRedOn: true,
        ledBlueOn: false,
      };
    }

    // CV (Constant Voltage) taper at 4.2 V
    const iCv = Math.max(0, (FULL_VOLTAGE_V - ocvV) / CELL_R_INT_OHM);
    if (iCv <= CHARGE_CUTOFF_A) {
      return {
        ocvV: FULL_VOLTAGE_V,
        terminalV: FULL_VOLTAGE_V,
        currentA: 0,
        absCurrentA: 0,
        phase: 'full',
        statusLabel: 'e mbushur plot (LED blu)',
        chipPowerW: 0,
        internalHeatW: 0,
        efficiencyPct: 0,
        cRate: 0,
        ledRedOn: false,
        ledBlueOn: true,
      };
    }

    return {
      ocvV,
      terminalV: FULL_VOLTAGE_V,
      currentA: iCv,
      absCurrentA: iCv,
      phase: 'cv',
      statusLabel: 'karikim CV (4,2 V konstant)',
      chipPowerW: (USB_VOLTAGE_V - FULL_VOLTAGE_V) * iCv,
      internalHeatW: iCv * iCv * CELL_R_INT_OHM,
      efficiencyPct: (FULL_VOLTAGE_V / USB_VOLTAGE_V) * 100,
      cRate: iCv / (CELL_CAPACITY_MAH / 1000),
      ledRedOn: true,
      ledBlueOn: false,
    };
  }

  // Discharge mode
  if (protectionEnabled && sim.protectionTripped === 'uvlo') {
    return {
      ocvV,
      terminalV: ocvV,
      currentA: 0,
      absCurrentA: 0,
      phase: 'uvlo_trip',
      statusLabel: 'mbrojtja: nën-tension (< 2,5 V)',
      chipPowerW: 0,
      internalHeatW: 0,
      efficiencyPct: 0,
      cRate: 0,
      ledRedOn: false,
      ledBlueOn: false,
    };
  }

  const rawI = ocvV / (load.resistanceOhm + CELL_R_INT_OHM);
  if (protectionEnabled && (rawI > OCP_CUTOFF_A || sim.protectionTripped === 'ocp')) {
    return {
      ocvV,
      terminalV: ocvV,
      currentA: 0,
      absCurrentA: 0,
      phase: 'ocp_trip',
      statusLabel: 'mbrojtja: mbi-rrymë (> 3 A)',
      chipPowerW: 0,
      internalHeatW: 0,
      efficiencyPct: 0,
      cRate: 0,
      ledRedOn: false,
      ledBlueOn: false,
    };
  }

  const vTerm = Math.max(0.1, ocvV - rawI * CELL_R_INT_OHM);
  const heatW = rawI * rawI * CELL_R_INT_OHM;
  const overheating = !protectionEnabled && loadKind === 'short' && sim.tempC >= 70;

  return {
    ocvV,
    terminalV: vTerm,
    currentA: -rawI,
    absCurrentA: rawI,
    phase: overheating ? 'thermal_warning' : 'discharging',
    statusLabel: overheating
      ? 'KUJDES: MBINXEHTË (> 70 °C)!'
      : `shkarkim (${load.shortLabel})`,
    chipPowerW: 0,
    internalHeatW: heatW,
    efficiencyPct: (vTerm / Math.max(0.1, ocvV)) * 100,
    cRate: rawI / (CELL_CAPACITY_MAH / 1000),
    ledRedOn: false,
    ledBlueOn: false,
  };
}

/** Step simulation forward by `simDtSec` simulated seconds */
export function stepBatterySim(
  sim: BatterySimState,
  mode: BatteryMode,
  chargeMa: ChargeCurrentOption,
  loadKind: LoadKind,
  protectionEnabled: boolean,
  simDtSec: number
): BatterySimState {
  const tel = computeBatteryTelemetry(mode, chargeMa, loadKind, protectionEnabled, sim);

  let nextSoc = sim.soc;
  let nextTrip = sim.protectionTripped;

  if (mode === 'charge') {
    nextTrip = 'none';
    if (tel.phase === 'full') {
      nextSoc = 1.0;
    } else if (tel.currentA > 0) {
      nextSoc = Math.min(1.0, sim.soc + (tel.currentA * simDtSec) / CELL_CAPACITY_AS);
    }
  } else if (mode === 'discharge') {
    const rawOcv = socToOcv(sim.soc);
    const load = getLoadSpec(loadKind);
    const rawI = rawOcv / (load.resistanceOhm + CELL_R_INT_OHM);
    if (protectionEnabled && rawI > OCP_CUTOFF_A) {
      nextTrip = 'ocp';
    } else if (protectionEnabled && rawOcv <= UVLO_CUTOFF_V) {
      nextTrip = 'uvlo';
    } else {
      nextTrip = 'none';
      nextSoc = Math.max(0.0, sim.soc - (rawI * simDtSec) / CELL_CAPACITY_AS);
      if (protectionEnabled && socToOcv(nextSoc) <= UVLO_CUTOFF_V) {
        nextTrip = 'uvlo';
      }
    }
  } else {
    nextTrip = 'none';
  }

  // First-order thermal model toward ambient (25 °C)
  const thermalGain = loadKind === 'short' && !protectionEnabled && mode === 'discharge' ? 1.8 : 0.45;
  const targetTemp = AMBIENT_TEMP_C + (tel.internalHeatW + tel.chipPowerW * 0.25) * 4.5 * thermalGain;
  const clampTarget = Math.min(145, targetTemp);
  const alpha = 1 - Math.exp(-simDtSec / 120);
  const nextTemp = sim.tempC + (clampTarget - sim.tempC) * alpha;

  return {
    soc: nextSoc,
    tempC: nextTemp,
    simHours: sim.simHours + simDtSec / 3600,
    protectionTripped: nextTrip,
  };
}

export function formatSimDuration(hours: number): string {
  const totalMin = Math.floor(hours * 60);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return `${h} orë ${m} min`;
}
