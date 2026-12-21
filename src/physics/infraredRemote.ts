export type WavelengthId = 'ir940' | 'ir850' | 'red650' | 'green532';

export type BarrierId =
  | 'none'
  | 'glass'
  | 'ir_acrylic'
  | 'paper'
  | 'cardboard'
  | 'aluminum'
  | 'mystery';

export type RemoteCommandId = 'power' | 'vol_up' | 'vol_down' | 'ch_up' | 'mute';

export interface WavelengthSpec {
  id: WavelengthId;
  nm: number;
  label: string;
  shortLabel: string;
  isInfrared: boolean;
  displayColor: string;
  beamColor: string;
  description: string;
}

export interface BarrierSpec {
  id: BarrierId;
  name: string;
  shortName: string;
  color: string;
  opacity: number;
  irTransmittance: number;
  visibleTransmittance: number;
  isMystery?: boolean;
  description: string;
}

export interface RemoteCommandSpec {
  id: RemoteCommandId;
  label: string;
  hexCode: string;
  binaryCode: string;
  tvAction: string;
}

export const WAVELENGTHS: WavelengthSpec[] = [
  {
    id: 'ir940',
    nm: 940,
    label: '940 nm (Infrakuq · Telekomanda)',
    shortLabel: '940 nm IR',
    isInfrared: true,
    displayColor: '#991b1b',
    beamColor: '#ef4444',
    description: 'Standardi i telekomandave TV (Hisense VIDAA). I padukshëm për syrin e njeriut.',
  },
  {
    id: 'ir850',
    nm: 850,
    label: '850 nm (Infrakuq i afërt)',
    shortLabel: '850 nm IR',
    isInfrared: true,
    displayColor: '#b91c1c',
    beamColor: '#f87171',
    description: 'Përdoret në kamerat e sigurisë; mund të shihet një shkëlqim i dobët i kuq.',
  },
  {
    id: 'red650',
    nm: 650,
    label: '650 nm (E kuqe e dukshme)',
    shortLabel: '650 nm',
    isInfrared: false,
    displayColor: '#dc2626',
    beamColor: '#ef4444',
    description: 'Dritë e kuqe e dukshme për krahasim. Përthithet nga plastika e zezë IR.',
  },
  {
    id: 'green532',
    nm: 532,
    label: '532 nm (E gjelbër e dukshme)',
    shortLabel: '532 nm',
    isInfrared: false,
    displayColor: '#16a34a',
    beamColor: '#22c55e',
    description: 'Dritë e gjelbër e dukshme. Marrësi IR i televizorit nuk e dekodon.',
  },
];

export const BARRIERS: BarrierSpec[] = [
  {
    id: 'none',
    name: 'Asgjë (Ajër)',
    shortName: 'Ajër',
    color: '#e2e8f0',
    opacity: 0,
    irTransmittance: 1.0,
    visibleTransmittance: 1.0,
    description: 'Pa pengesë ndërmjet telekomandës dhe marrësit (T = 100%).',
  },
  {
    id: 'glass',
    name: 'Xham i zakonshëm',
    shortName: 'Xham',
    color: '#93c5fd',
    opacity: 0.36,
    irTransmittance: 0.86,
    visibleTransmittance: 0.92,
    description: 'Xhami transparent e lë rrezatimin IR të kalojë me humbje të vogla reflektimi.',
  },
  {
    id: 'ir_acrylic',
    name: 'Plastikë e zezë (Filtër IR)',
    shortName: 'Plastikë IR',
    color: '#1e1b2e',
    opacity: 0.9,
    irTransmittance: 0.78,
    visibleTransmittance: 0.04,
    description: 'E zezë për syrin (bllokon dritën e dukshme), por e tejdukshme për IR!',
  },
  {
    id: 'paper',
    name: 'Letër e bardhë',
    shortName: 'Letër',
    color: '#f8fafc',
    opacity: 0.92,
    irTransmittance: 0.24,
    visibleTransmittance: 0.16,
    description: 'Shpërndan dhe përthith pjesën më të madhe të sinjalit.',
  },
  {
    id: 'cardboard',
    name: 'Karton i trashë',
    shortName: 'Karton',
    color: '#b08968',
    opacity: 0.98,
    irTransmittance: 0.04,
    visibleTransmittance: 0.0,
    description: 'Bllokon pothuajse plotësisht rrezatimin infrakuq.',
  },
  {
    id: 'aluminum',
    name: 'Fletë alumini',
    shortName: 'Alumin',
    color: '#cbd5e1',
    opacity: 1.0,
    irTransmittance: 0.0,
    visibleTransmittance: 0.0,
    description: 'Pasqyron plotësisht rrezet IR dhe e ndërpret sinjalin (T = 0%).',
  },
  {
    id: 'mystery',
    name: '? Filtri X',
    shortName: '? Filtri X',
    color: '#6366f1',
    opacity: 0.65,
    irTransmittance: 0.42,
    visibleTransmittance: 0.18,
    isMystery: true,
    description: 'Material i panjohur. Llogarit tejdukshmërinë T = E / E₀ nga matjet!',
  },
];

export const REMOTE_COMMANDS: RemoteCommandSpec[] = [
  {
    id: 'power',
    label: 'POWER',
    hexCode: '0x04FB0C',
    binaryCode: '00001100',
    tvAction: 'Ndez / Fik TV',
  },
  {
    id: 'vol_up',
    label: 'VOL +',
    hexCode: '0x04FB10',
    binaryCode: '00010000',
    tvAction: 'Rrit volumin',
  },
  {
    id: 'vol_down',
    label: 'VOL −',
    hexCode: '0x04FB11',
    binaryCode: '00010001',
    tvAction: 'Ul volumin',
  },
  {
    id: 'ch_up',
    label: 'CH +',
    hexCode: '0x04FB12',
    binaryCode: '00010010',
    tvAction: 'Kanali tjetër',
  },
  {
    id: 'mute',
    label: 'MUTE',
    hexCode: '0x04FB0E',
    binaryCode: '00001110',
    tvAction: 'Hesht zërin',
  },
];

export const C_LIGHT_MS = 2.99792458e8;
export const H_PLANCK_JS = 6.62607015e-34;
export const EV_J = 1.602176634e-19;
export const BASE_INTENSITY_MWSR = 90; // At r = 0.30 m, E0 = 90 / 0.09 = 1000 mW/m^2
export const RECEIVER_THRESHOLD_MWM2 = 45;
export const CARRIER_FREQ_KHZ = 38;

export function getWavelength(id: WavelengthId): WavelengthSpec {
  return WAVELENGTHS.find((w) => w.id === id) ?? WAVELENGTHS[0];
}

export function getBarrier(id: BarrierId): BarrierSpec {
  return BARRIERS.find((b) => b.id === id) ?? BARRIERS[0];
}

export function getRemoteCommand(id: RemoteCommandId): RemoteCommandSpec {
  return REMOTE_COMMANDS.find((c) => c.id === id) ?? REMOTE_COMMANDS[0];
}

export interface InfraredRemoteState {
  wavelength: WavelengthSpec;
  barrier: BarrierSpec;
  command: RemoteCommandSpec;
  distanceM: number;
  frequencyTHz: number;
  photonEnergyEv: number;
  intensityMwSr: number;
  angularFactor: number;
  transmittance: number;
  freeSpaceIrradianceMwM2: number;
  measuredIrradianceMwM2: number;
  signalStrengthPct: number;
  receiverTriggered: boolean;
  tvDecoded: boolean;
}

export function computeInfraredRemote(
  wavelengthId: WavelengthId,
  barrierId: BarrierId,
  commandId: RemoteCommandId,
  distanceCm: number,
  angleDeg: number,
  powerPct: number
): InfraredRemoteState {
  const wavelength = getWavelength(wavelengthId);
  const barrier = getBarrier(barrierId);
  const command = getRemoteCommand(commandId);

  const clampedDistCm = Math.max(15, Math.min(120, distanceCm));
  const distanceM = clampedDistCm / 100;
  const lambdaM = wavelength.nm * 1e-9;
  const frequencyHz = C_LIGHT_MS / lambdaM;
  const frequencyTHz = frequencyHz / 1e12;
  const photonEnergyEv = (H_PLANCK_JS * frequencyHz) / EV_J;

  const intensityMwSr = BASE_INTENSITY_MWSR * (Math.max(0, powerPct) / 100);
  const thetaRad = (Math.abs(angleDeg) * Math.PI) / 180;
  const angularFactor = thetaRad >= Math.PI / 2 ? 0 : Math.pow(Math.cos(thetaRad), 2.2);

  const transmittance = wavelength.isInfrared
    ? barrier.irTransmittance
    : barrier.visibleTransmittance;

  const freeSpaceIrradianceMwM2 =
    (intensityMwSr * angularFactor) / (distanceM * distanceM);
  const measuredIrradianceMwM2 = freeSpaceIrradianceMwM2 * transmittance;

  const signalStrengthPct = Math.min(
    100,
    Math.round((measuredIrradianceMwM2 / 1000) * 100)
  );
  const receiverTriggered = measuredIrradianceMwM2 >= RECEIVER_THRESHOLD_MWM2;
  const tvDecoded = receiverTriggered && wavelength.isInfrared;

  return {
    wavelength,
    barrier,
    command,
    distanceM,
    frequencyTHz,
    photonEnergyEv,
    intensityMwSr,
    angularFactor,
    transmittance,
    freeSpaceIrradianceMwM2,
    measuredIrradianceMwM2,
    signalStrengthPct,
    receiverTriggered,
    tvDecoded,
  };
}

/** Generate a normalized 38 kHz modulated NEC-style pulse sequence (0..1) */
export function buildPulseTrain(command: RemoteCommandSpec): number[] {
  const bits = `1010${command.binaryCode}`;
  const out: number[] = [];
  // Lead burst
  out.push(1, 1, 1, 1, 0, 0);
  for (let i = 0; i < bits.length; i++) {
    out.push(1);
    if (bits[i] === '1') {
      out.push(0, 0, 0);
    } else {
      out.push(0);
    }
  }
  out.push(1, 0, 0, 0);
  return out;
}

export interface IrMeasurement {
  id: number;
  distanceCm: number;
  angleDeg: number;
  barrierId: BarrierId;
  wavelengthId: WavelengthId;
  irradianceMwM2: number;
  freeSpaceMwM2: number;
  transmittancePct: number;
}
