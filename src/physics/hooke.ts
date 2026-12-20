export const HOOKE_G = 10; // N/kg (Grade 6 convention: 100 g = 1,00 N)
export const NATURAL_LENGTH_CM = 12.0; // L_0 = 12,0 cm unloaded spring length

export interface SpringSpec {
  id: string;
  name: string;
  shortLabel: string;
  kNcm: number; // Spring stiffness constant k in N/cm
  color: string;
  wireRadius: number;
  metalness: number;
  roughness: number;
  isParallel?: boolean;
  isMystery?: boolean;
}

export const SPRINGS: SpringSpec[] = [
  {
    id: 'soft',
    name: 'Bronz e butë',
    shortLabel: 'Bronz',
    kNcm: 0.25,
    color: '#d97736',
    wireRadius: 0.013,
    metalness: 0.88,
    roughness: 0.22,
  },
  {
    id: 'medium',
    name: 'Çelik mesatare',
    shortLabel: 'Çelik',
    kNcm: 0.5,
    color: '#cbd5e1',
    wireRadius: 0.017,
    metalness: 0.86,
    roughness: 0.22,
  },
  {
    id: 'stiff',
    name: 'Krom e fortë',
    shortLabel: 'Krom',
    kNcm: 1.0,
    color: '#94a3b8',
    wireRadius: 0.023,
    metalness: 0.92,
    roughness: 0.16,
  },
  {
    id: 'parallel',
    name: '2 Susta paralele',
    shortLabel: '2× Paralele',
    kNcm: 1.0, // Two 0.50 N/cm steel springs in parallel => k_eq = 0.50 + 0.50 = 1.00 N/cm
    color: '#cbd5e1',
    wireRadius: 0.017,
    metalness: 0.86,
    roughness: 0.22,
    isParallel: true,
  },
  {
    id: 'x',
    name: 'Susta X',
    shortLabel: '? X',
    kNcm: 0.4, // Mystery stiffness k_X = 0,40 N/cm
    color: '#8b5cf6',
    wireRadius: 0.018,
    metalness: 0.82,
    roughness: 0.25,
    isMystery: true,
  },
];

export interface HookePhysicsState {
  forceN: number; // Applied gravity load F = G = m * g (N)
  naturalLengthCm: number; // L_0 (cm)
  extensionCm: number; // Equilibrium Δx = F / k (cm)
  totalLengthCm: number; // Equilibrium L = L_0 + Δx (cm)
  stiffnessNcm: number; // k (N/cm)
  naturalFreqRadS: number; // ω = sqrt(k_SI / m_kg) for realistic 3D oscillation speed
}

export function getSpringById(id: string): SpringSpec {
  return SPRINGS.find((s) => s.id === id) ?? SPRINGS[1];
}

export function computeHooke(springId: string, massG: number): HookePhysicsState {
  const spring = getSpringById(springId);
  const forceN = (massG / 1000) * HOOKE_G;
  const extensionCm = forceN / spring.kNcm;
  const totalLengthCm = NATURAL_LENGTH_CM + extensionCm;

  // k_SI [N/m] = kNcm * 100; effective mass includes ~35 g spring+hanger inertia when m = 0
  const kSiNm = spring.kNcm * 100;
  const effMassKg = Math.max(0.035, massG / 1000);
  // Scale slightly for pleasing classroom visual tempo (~1.2–2.8 Hz)
  const naturalFreqRadS = Math.min(16, Math.max(5.5, Math.sqrt(kSiNm / effMassKg) * 0.48));

  return {
    forceN,
    naturalLengthCm: NATURAL_LENGTH_CM,
    extensionCm,
    totalLengthCm,
    stiffnessNcm: spring.kNcm,
    naturalFreqRadS,
  };
}

/** Least-squares proportional slope k = Σ(Δx · F) / Σ(Δx²) for points with Δx > 0 */
export function fitHookeStiffness(
  points: { extensionCm: number; forceN: number }[]
): number | null {
  const valid = points.filter((p) => p.extensionCm > 0.01);
  if (valid.length < 2) return null;
  let sumXY = 0;
  let sumXX = 0;
  for (const p of valid) {
    sumXY += p.extensionCm * p.forceN;
    sumXX += p.extensionCm * p.extensionCm;
  }
  if (sumXX < 1e-9) return null;
  return sumXY / sumXX;
}
