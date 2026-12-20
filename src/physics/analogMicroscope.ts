export interface AnalogSpecimen {
  id: string;
  name: string;
  shortLabel: string;
  featureSizeUm: number;
  bgColor: string;
  accentColor: string;
  description: string;
  isMystery?: boolean;
}

export interface AnalogObjective {
  index: 0 | 1 | 2 | 3;
  label: string;
  mag: number;
  bandColor: string;
  barrelLen: number;
  optimalFocusMm: number;
  minSafeFocusMm: number;
  baseDepthOfFieldMm: number;
}

export interface AnalogEyepiece {
  index: 0 | 1 | 2;
  label: string;
  mag: 5 | 10 | 16;
  fieldNumberMm: number; // Standard ocular field number FN (mm)
}

export const ANALOG_SPECIMENS: AnalogSpecimen[] = [
  {
    id: 'paramecium',
    name: 'Parameci',
    shortLabel: 'Paramec',
    featureSizeUm: 180,
    bgColor: '#f8fafc',
    accentColor: '#0284c7',
    description: 'Gjallesë njëqelizore ovale me qerpikë dhe vakuola të vogla.',
  },
  {
    id: 'onion',
    name: 'Qeliza e qepës',
    shortLabel: 'Qepë',
    featureSizeUm: 130,
    bgColor: '#fefce8',
    accentColor: '#9333ea',
    description: 'Mure qelizore bimore drejtkëndore me bërthama vjollcë.',
  },
  {
    id: 'blood',
    name: 'Gjak njeriu',
    shortLabel: 'Gjak',
    featureSizeUm: 8,
    bgColor: '#fff1f2',
    accentColor: '#be123c',
    description: 'Eritrocite diskoide (~8 μm) dhe rruaza të bardha gjaku.',
  },
  {
    id: 'diatom',
    name: 'Diatome',
    shortLabel: 'Diatom',
    featureSizeUm: 55,
    bgColor: '#ecfeff',
    accentColor: '#0891b2',
    description: 'Alga mikroskopike me guaskë silicike simetrike rrezore.',
  },
  {
    id: 'x',
    name: 'Mostra X',
    shortLabel: '? X',
    featureSizeUm: 35, // Mystery feature size (35 μm)
    bgColor: '#f0f9ff',
    accentColor: '#0369a1',
    description: 'Mikro-unaza me diametër të panjohur — mate me mikrometrin e okularit!',
    isMystery: true,
  },
];

export const ANALOG_OBJECTIVES: AnalogObjective[] = [
  {
    index: 0,
    label: '4×',
    mag: 4,
    bandColor: '#dc2626',
    barrelLen: 0.16,
    optimalFocusMm: 1.75,
    minSafeFocusMm: 0.5,
    baseDepthOfFieldMm: 0.38,
  },
  {
    index: 1,
    label: '10×',
    mag: 10,
    bandColor: '#eab308',
    barrelLen: 0.22,
    optimalFocusMm: 1.4,
    minSafeFocusMm: 0.55,
    baseDepthOfFieldMm: 0.24,
  },
  {
    index: 2,
    label: '40×',
    mag: 40,
    bandColor: '#2563eb',
    barrelLen: 0.29,
    optimalFocusMm: 1.05,
    minSafeFocusMm: 0.65,
    baseDepthOfFieldMm: 0.12,
  },
  {
    index: 3,
    label: '100×',
    mag: 100,
    bandColor: '#f8fafc',
    barrelLen: 0.35,
    optimalFocusMm: 0.85,
    minSafeFocusMm: 0.72,
    baseDepthOfFieldMm: 0.065,
  },
];

export const ANALOG_EYEPIECES: AnalogEyepiece[] = [
  { index: 0, label: '5×', mag: 5, fieldNumberMm: 16 },
  { index: 1, label: '10×', mag: 10, fieldNumberMm: 18 },
  { index: 2, label: '16×', mag: 16, fieldNumberMm: 14 },
];

export interface AnalogMicroscopePhysics {
  specimen: AnalogSpecimen;
  objective: AnalogObjective;
  eyepiece: AnalogEyepiece;
  totalMag: number; // M_obj * M_ok
  fovUm: number; // (FN / M_tot) * 1000 * factor
  umPerTick: number; // Ocular micrometer scale value (10 major divisions across 60% FOV)
  depthOfFieldMm: number; // Wider when iris diaphragm is closed
  defocusMm: number;
  sharpnessPct: number; // 0..100
  blurPx: number;
  brightnessFactor: number; // Combines illuminator intensity & iris aperture
  contrastFactor: number; // Higher when iris is slightly stopped down
}

export function getAnalogSpecimenById(id: string): AnalogSpecimen {
  return ANALOG_SPECIMENS.find((s) => s.id === id) ?? ANALOG_SPECIMENS[0];
}

export function getAnalogObjective(index: 0 | 1 | 2 | 3): AnalogObjective {
  return ANALOG_OBJECTIVES[index] ?? ANALOG_OBJECTIVES[0];
}

export function getAnalogEyepiece(index: 0 | 1 | 2): AnalogEyepiece {
  return ANALOG_EYEPIECES[index] ?? ANALOG_EYEPIECES[1];
}

export function computeAnalogMicroscope(
  specimenId: string,
  objectiveIndex: 0 | 1 | 2 | 3,
  eyepieceIndex: 0 | 1 | 2,
  focusMm: number,
  irisPct: number, // 15..100% open
  lightPct: number // 0..100%
): AnalogMicroscopePhysics {
  const specimen = getAnalogSpecimenById(specimenId);
  const objective = getAnalogObjective(objectiveIndex);
  const eyepiece = getAnalogEyepiece(eyepieceIndex);

  const totalMag = objective.mag * eyepiece.mag;
  // Standard compound microscope FOV = FN / M_obj (converted to μm), scaled subtly by eyepiece
  const fovUm = Math.round((eyepiece.fieldNumberMm * 220) / (objective.mag * (eyepiece.mag / 10)));

  // 10 major ticks on the ocular micrometer span 60% of the field diameter
  const umPerTick = Math.round(((fovUm * 0.6) / 10) * 10) / 10;

  // Closing the iris diaphragm widens depth of field and raises contrast while dimming light
  const irisFrac = Math.max(0.15, Math.min(1, irisPct / 100));
  const dofBoost = 1 + (1 - irisFrac) * 0.9;
  const depthOfFieldMm = objective.baseDepthOfFieldMm * dofBoost;

  const defocusMm = Math.abs(focusMm - objective.optimalFocusMm);
  const normDefocus = defocusMm / depthOfFieldMm;
  const sharpness = Math.exp(-0.5 * normDefocus * normDefocus);
  const sharpnessPct = Math.round(sharpness * 100);
  const blurPx = Math.min(11, normDefocus * 3.6);

  const lightFrac = lightPct / 100;
  const brightnessFactor = Math.min(1.3, 0.12 + lightFrac * (0.35 + irisFrac * 0.95));
  const contrastFactor = 0.85 + (1 - irisFrac) * 0.55;

  return {
    specimen,
    objective,
    eyepiece,
    totalMag,
    fovUm,
    umPerTick,
    depthOfFieldMm,
    defocusMm,
    sharpnessPct,
    blurPx,
    brightnessFactor,
    contrastFactor,
  };
}
