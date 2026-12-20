export const ARCHIMEDES_G = 10; // N/kg (Grade 6 convention: 100 g = 1,00 N)

export interface TestBodyMaterial {
  id: string;
  name: string;
  shortLabel: string;
  densityGcm3: number; // g/cm³ (= 1000 kg/m³)
  color: string;
  metalness: number;
  roughness: number;
  isMystery?: boolean;
}

export interface LiquidMedium {
  id: string;
  name: string;
  shortLabel: string;
  densityGcm3: number; // g/cm³
  color: string;
  opacity: number;
}

export const TEST_BODIES: TestBodyMaterial[] = [
  {
    id: 'wood',
    name: 'Dru lisi',
    shortLabel: 'Dru',
    densityGcm3: 0.6,
    color: '#b07d4f',
    metalness: 0.05,
    roughness: 0.78,
  },
  {
    id: 'ice',
    name: 'Akull',
    shortLabel: 'Akull',
    densityGcm3: 0.92,
    color: '#bae6fd',
    metalness: 0.1,
    roughness: 0.15,
  },
  {
    id: 'al',
    name: 'Alumin',
    shortLabel: 'Al',
    densityGcm3: 2.7,
    color: '#cbd5e1',
    metalness: 0.82,
    roughness: 0.24,
  },
  {
    id: 'fe',
    name: 'Hekur',
    shortLabel: 'Fe',
    densityGcm3: 7.8,
    color: '#475569',
    metalness: 0.78,
    roughness: 0.34,
  },
  {
    id: 'cu',
    name: 'Bakër',
    shortLabel: 'Cu',
    densityGcm3: 8.9,
    color: '#d97736',
    metalness: 0.88,
    roughness: 0.22,
  },
  {
    id: 'x',
    name: 'Trupi X',
    shortLabel: '? X',
    densityGcm3: 2.5, // Mermer / Kuarc (2,50 g/cm³)
    color: '#7c3aed',
    metalness: 0.35,
    roughness: 0.38,
    isMystery: true,
  },
];

export const LIQUIDS: LiquidMedium[] = [
  {
    id: 'alcohol',
    name: 'Alkool',
    shortLabel: 'Alkool',
    densityGcm3: 0.8,
    color: '#a5f3fc',
    opacity: 0.34,
  },
  {
    id: 'oil',
    name: 'Vaj ulliri',
    shortLabel: 'Vaj',
    densityGcm3: 0.92,
    color: '#fde047',
    opacity: 0.44,
  },
  {
    id: 'water',
    name: 'Ujë i pastër',
    shortLabel: 'Ujë',
    densityGcm3: 1.0,
    color: '#38bdf8',
    opacity: 0.38,
  },
  {
    id: 'brine',
    name: 'Ujë deti (shëllirë)',
    shortLabel: 'Shëllirë',
    densityGcm3: 1.2,
    color: '#0ea5e9',
    opacity: 0.45,
  },
];

export type ImmersionBehavior = 'suspended' | 'floating_slack' | 'floating_free' | 'sunk_free';

export interface ArchimedesState {
  massG: number; // m_0 (g)
  weightInAirN: number; // G_0 (N)
  submergedFraction: number; // 0..1
  displacedVolumeCm3: number; // V_zhytur (cm³ = mL)
  displacedLiquidMassG: number; // m_lëng (g)
  buoyantForceN: number; // F_A = G_lëng (N)
  apparentWeightN: number; // G_dinamometër (N)
  behavior: ImmersionBehavior;
  floatsNaturally: boolean;
}

export function getBodyById(id: string): TestBodyMaterial {
  return TEST_BODIES.find((b) => b.id === id) ?? TEST_BODIES[2];
}

export function getLiquidById(id: string): LiquidMedium {
  return LIQUIDS.find((l) => l.id === id) ?? LIQUIDS[2];
}

export function computeArchimedes(
  bodyId: string,
  liquidId: string,
  volumeCm3: number,
  loweringPct: number,
  isReleased: boolean
): ArchimedesState {
  const body = getBodyById(bodyId);
  const liquid = getLiquidById(liquidId);

  const massG = body.densityGcm3 * volumeCm3;
  const weightInAirN = (massG / 1000) * ARCHIMEDES_G;
  const floatsNaturally = body.densityGcm3 <= liquid.densityGcm3;
  const eqFloatFraction = floatsNaturally
    ? Math.min(1, body.densityGcm3 / liquid.densityGcm3)
    : 1;

  let submergedFraction = 0;
  let behavior: ImmersionBehavior = 'suspended';

  if (isReleased) {
    if (floatsNaturally) {
      submergedFraction = eqFloatFraction;
      behavior = 'floating_free';
    } else {
      submergedFraction = 1;
      behavior = 'sunk_free';
    }
  } else {
    const requestedFrac = Math.max(0, Math.min(1, loweringPct / 100));
    if (floatsNaturally && requestedFrac >= eqFloatFraction && requestedFrac > 0) {
      submergedFraction = eqFloatFraction;
      behavior = 'floating_slack';
    } else {
      submergedFraction = requestedFrac;
      behavior = 'suspended';
    }
  }

  const displacedVolumeCm3 = volumeCm3 * submergedFraction;
  const displacedLiquidMassG = displacedVolumeCm3 * liquid.densityGcm3;
  const buoyantForceN = (displacedLiquidMassG / 1000) * ARCHIMEDES_G;

  const apparentWeightN = isReleased
    ? 0
    : Math.max(0, weightInAirN - buoyantForceN);

  return {
    massG,
    weightInAirN,
    submergedFraction,
    displacedVolumeCm3,
    displacedLiquidMassG,
    buoyantForceN,
    apparentWeightN,
    behavior,
    floatsNaturally,
  };
}
