export interface CoreMaterial {
  id: string;
  name: string;
  shortLabel: string;
  kCore: number; // mT per (turn · A)
  color: string;
  metalness: number;
  roughness: number;
  isHollow?: boolean;
  isMystery?: boolean;
}

export const MAX_TRAY_CLIPS = 32;
export const MT_PER_CLIP = 0.8; // 1 paperclip lifted per 0.8 mT

export const CORE_MATERIALS: CoreMaterial[] = [
  {
    id: 'air',
    name: 'Ajër (pa bërthamë)',
    shortLabel: 'Ajër',
    kCore: 0.002,
    color: '#cbd5e1',
    metalness: 0.1,
    roughness: 0.5,
    isHollow: true,
  },
  {
    id: 'al',
    name: 'Alumin',
    shortLabel: 'Al',
    kCore: 0.0022,
    color: '#e2e8f0',
    metalness: 0.82,
    roughness: 0.22,
  },
  {
    id: 'fe',
    name: 'Hekur i butë',
    shortLabel: 'Fe',
    kCore: 0.08,
    color: '#475569',
    metalness: 0.78,
    roughness: 0.34,
  },
  {
    id: 'steel',
    name: 'Çelik',
    shortLabel: 'Çelik',
    kCore: 0.05,
    color: '#64748b',
    metalness: 0.88,
    roughness: 0.24,
  },
  {
    id: 'x',
    name: 'Bërthama X',
    shortLabel: '? X',
    kCore: 0.065,
    color: '#7c3aed',
    metalness: 0.84,
    roughness: 0.26,
    isMystery: true,
  },
];

export interface ElectromagnetState {
  magneticFieldMt: number; // B in mT
  clipsLifted: number; // 0..MAX_TRAY_CLIPS
  supplyVoltageV: number; // V = I * R_coil
  compassHeadingDeg: number; // 0, 180, or 90 (ambient rest when I = 0)
  northPoleSide: 'bottom' | 'top' | 'none';
}

export function getCoreById(id: string): CoreMaterial {
  return CORE_MATERIALS.find((c) => c.id === id) ?? CORE_MATERIALS[2];
}

export function computeElectromagnet(
  coreId: string,
  turns: number,
  currentA: number,
  polarity: 1 | -1
): ElectromagnetState {
  const core = getCoreById(coreId);
  const magneticFieldMt = core.kCore * turns * currentA;
  const clipsLifted = Math.min(MAX_TRAY_CLIPS, Math.floor((magneticFieldMt + 1e-6) / MT_PER_CLIP));

  // Coil resistance increases slightly with number of wire turns: R ≈ 0.8 + 0.02 * N ohms
  const coilResistanceOhm = 0.8 + 0.02 * turns;
  const supplyVoltageV = currentA * coilResistanceOhm;

  const isActive = currentA > 0.01;
  const northPoleSide: 'bottom' | 'top' | 'none' = !isActive
    ? 'none'
    : polarity === 1
      ? 'bottom'
      : 'top';

  const compassHeadingDeg = !isActive ? 90 : polarity === 1 ? 0 : 180;

  return {
    magneticFieldMt,
    clipsLifted,
    supplyVoltageV,
    compassHeadingDeg,
    northPoleSide,
  };
}

export function fitProportionalSlope(points: { x: number; y: number }[]): number | null {
  if (points.length < 2) return null;
  let sumXY = 0;
  let sumXX = 0;
  for (const p of points) {
    sumXY += p.x * p.y;
    sumXX += p.x * p.x;
  }
  if (sumXX < 1e-9) return null;
  return sumXY / sumXX;
}
