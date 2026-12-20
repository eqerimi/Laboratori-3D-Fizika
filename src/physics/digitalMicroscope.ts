export interface MicroscopeSpecimen {
  id: string;
  name: string;
  shortLabel: string;
  featureSizeUm: number; // Real characteristic size (cell / dot / trace) in μm
  bgColor: string;
  accentColor: string;
  description: string;
  isMystery?: boolean;
}

export interface DigitalObjective {
  index: 0 | 1 | 2 | 3;
  label: string;
  mag: number; // Objective magnification
  totalMag: number; // Including 10× camera/monitor optical factor
  bandColor: string;
  barrelLen: number;
  fovUm: number; // Field of view diameter in μm
  optimalFocusMm: number; // Ideal focus Z height (mm)
  minSafeFocusMm: number; // Hard safety stop to protect slide
  depthOfFieldMm: number; // Narrower at higher magnification!
}

export const CAMERA_OPTICAL_FACTOR = 10;

export const MICROSCOPE_SPECIMENS: MicroscopeSpecimen[] = [
  {
    id: 'onion',
    name: 'Qeliza e qepës',
    shortLabel: 'Qepë',
    featureSizeUm: 140,
    bgColor: '#fef9e7',
    accentColor: '#a855f7',
    description: 'Mure qelizore poligonale me bërthama të ngjyrosura.',
  },
  {
    id: 'blood',
    name: 'Qeliza gjaku',
    shortLabel: 'Gjak',
    featureSizeUm: 8,
    bgColor: '#fff1f2',
    accentColor: '#e11d48',
    description: 'Eritrocite diskoide (~8 μm) dhe leukocite më të mëdha.',
  },
  {
    id: 'leaf',
    name: 'Stoma e gjethes',
    shortLabel: 'Gjethe',
    featureSizeUm: 45,
    bgColor: '#ecfdf5',
    accentColor: '#16a34a',
    description: 'Kloroplaste të gjelbra dhe qeliza roje rreth stomës.',
  },
  {
    id: 'chip',
    name: 'Mikroqark (CPU)',
    shortLabel: 'CPU',
    featureSizeUm: 18,
    bgColor: '#0f172a',
    accentColor: '#eab308',
    description: 'Gjurmë metalike paralelë dhe pika kontakti prej ari.',
  },
  {
    id: 'x',
    name: 'Mostra X',
    shortLabel: '? X',
    featureSizeUm: 25, // Mystery feature size (25 μm)
    bgColor: '#f5f3ff',
    accentColor: '#7c3aed',
    description: 'Rrjet mikropikash me madhësi të panjohur — mate me shkallën digjitale!',
    isMystery: true,
  },
];

export const DIGITAL_OBJECTIVES: DigitalObjective[] = [
  {
    index: 0,
    label: '4×',
    mag: 4,
    totalMag: 40,
    bandColor: '#dc2626',
    barrelLen: 0.16,
    fovUm: 1000,
    optimalFocusMm: 1.65,
    minSafeFocusMm: 0.5,
    depthOfFieldMm: 0.42,
  },
  {
    index: 1,
    label: '10×',
    mag: 10,
    totalMag: 100,
    bandColor: '#eab308',
    barrelLen: 0.22,
    fovUm: 400,
    optimalFocusMm: 1.35,
    minSafeFocusMm: 0.55,
    depthOfFieldMm: 0.26,
  },
  {
    index: 2,
    label: '40×',
    mag: 40,
    totalMag: 400,
    bandColor: '#2563eb',
    barrelLen: 0.28,
    fovUm: 100,
    optimalFocusMm: 1.05,
    minSafeFocusMm: 0.65,
    depthOfFieldMm: 0.14,
  },
  {
    index: 3,
    label: '100×',
    mag: 100,
    totalMag: 1000,
    bandColor: '#f8fafc',
    barrelLen: 0.34,
    fovUm: 40,
    optimalFocusMm: 0.85,
    minSafeFocusMm: 0.72,
    depthOfFieldMm: 0.08,
  },
];

export interface DigitalMicroscopeState {
  specimen: MicroscopeSpecimen;
  objective: DigitalObjective;
  totalMag: number;
  fovUm: number;
  scaleBarUm: number;
  scaleBarFraction: number; // fraction of screen width (0..1)
  defocusMm: number;
  sharpnessPct: number; // 0..100
  blurPx: number; // canvas filter blur amount
  brightnessFactor: number; // LED lighting brightness
  apparentSizeMm: number; // Apparent size on a 220 mm wide monitor
}

export function getSpecimenById(id: string): MicroscopeSpecimen {
  return MICROSCOPE_SPECIMENS.find((s) => s.id === id) ?? MICROSCOPE_SPECIMENS[0];
}

export function getDigitalObjective(index: 0 | 1 | 2 | 3): DigitalObjective {
  return DIGITAL_OBJECTIVES[index] ?? DIGITAL_OBJECTIVES[0];
}

export function computeDigitalMicroscope(
  specimenId: string,
  objectiveIndex: 0 | 1 | 2 | 3,
  focusMm: number,
  ledPct: number
): DigitalMicroscopeState {
  const specimen = getSpecimenById(specimenId);
  const objective = getDigitalObjective(objectiveIndex);

  const defocusMm = Math.abs(focusMm - objective.optimalFocusMm);
  const normDefocus = defocusMm / objective.depthOfFieldMm;
  const sharpness = Math.exp(-0.5 * normDefocus * normDefocus);
  const sharpnessPct = Math.round(sharpness * 100);
  const blurPx = Math.min(12, normDefocus * 3.8);

  // Nice round scale bar (~20–25% of FOV)
  const scaleBarUm =
    objective.fovUm >= 1000
      ? 200
      : objective.fovUm >= 400
        ? 100
        : objective.fovUm >= 100
          ? 20
          : 10;
  const scaleBarFraction = scaleBarUm / objective.fovUm;

  const brightnessFactor = 0.15 + (ledPct / 100) * 1.05;
  const apparentSizeMm = (specimen.featureSizeUm * objective.totalMag) / 1000;

  return {
    specimen,
    objective,
    totalMag: objective.totalMag,
    fovUm: objective.fovUm,
    scaleBarUm,
    scaleBarFraction,
    defocusMm,
    sharpnessPct,
    blurPx,
    brightnessFactor,
    apparentSizeMm,
  };
}
