export interface CathodeMaterial {
  id: string;
  symbol: string;
  name: string;
  workFunctionEv: number; // eV
  color: string;
  metalness: number;
  roughness: number;
  isMystery?: boolean;
}

export const PLANCK_H = 6.62607015e-34; // J·s
export const SPEED_OF_LIGHT = 2.99792458e8; // m/s
export const ELEMENTARY_CHARGE = 1.602176634e-19; // C
export const ELECTRON_MASS = 9.1093837015e-31; // kg
export const HC_EV_NM = 1239.841984; // eV·nm

export const CATHODE_MATERIALS: CathodeMaterial[] = [
  { id: 'cs', symbol: 'Cs', name: 'Ceziumi', workFunctionEv: 2.14, color: '#d8c593', metalness: 0.85, roughness: 0.25 },
  { id: 'na', symbol: 'Na', name: 'Natriumi', workFunctionEv: 2.28, color: '#cbd5e1', metalness: 0.82, roughness: 0.28 },
  { id: 'ca', symbol: 'Ca', name: 'Kalciumi', workFunctionEv: 2.87, color: '#b9c0cc', metalness: 0.78, roughness: 0.34 },
  { id: 'zn', symbol: 'Zn', name: 'Zinku', workFunctionEv: 4.30, color: '#94a3b8', metalness: 0.86, roughness: 0.26 },
  { id: 'cu', symbol: 'Cu', name: 'Bakri', workFunctionEv: 4.70, color: '#d97745', metalness: 0.9, roughness: 0.22 },
  { id: 'pt', symbol: 'Pt', name: 'Platini', workFunctionEv: 5.65, color: '#e2e8f0', metalness: 0.95, roughness: 0.16 },
  { id: 'x', symbol: '?', name: 'Metali X', workFunctionEv: 3.45, color: '#a78bfa', metalness: 0.84, roughness: 0.24, isMystery: true },
];

export interface PhysicsState {
  frequencyHz: number;
  frequency1e14Hz: number;
  photonEnergyEv: number;
  workFunctionEv: number;
  thresholdWavelengthNm: number;
  emitsElectrons: boolean;
  maxKineticEnergyEv: number;
  stoppingPotentialV: number; // positive magnitude U0 (V)
  maxVelocityKmS: number;
  photocurrentNa: number; // nA
  electronsReachAnode: boolean;
  wavelengthColor: string;
  spectrumBand: string;
}

export function getMaterialById(id: string): CathodeMaterial {
  return CATHODE_MATERIALS.find((m) => m.id === id) ?? CATHODE_MATERIALS[1];
}

export function wavelengthToColor(nm: number): string {
  if (nm < 380) return '#7c3aed'; // UV violet representation
  if (nm < 440) {
    const t = (nm - 380) / (440 - 380);
    const r = Math.round(139 - t * 80);
    const g = Math.round(45 + t * 30);
    const b = 235;
    return `rgb(${r}, ${g}, ${b})`;
  }
  if (nm < 490) {
    const t = (nm - 440) / (490 - 440);
    const r = Math.round(59 - t * 59);
    const g = Math.round(110 + t * 125);
    const b = 245;
    return `rgb(${r}, ${g}, ${b})`;
  }
  if (nm < 510) {
    const t = (nm - 490) / (510 - 490);
    const g = 225;
    const b = Math.round(245 - t * 185);
    return `rgb(0, ${g}, ${b})`;
  }
  if (nm < 580) {
    const t = (nm - 510) / (580 - 510);
    const r = Math.round(t * 245);
    const g = Math.round(220 + t * 10);
    const b = Math.round(60 - t * 50);
    return `rgb(${r}, ${g}, ${b})`;
  }
  if (nm < 645) {
    const t = (nm - 580) / (645 - 580);
    const r = 245;
    const g = Math.round(220 - t * 170);
    return `rgb(${r}, ${g}, 15)`;
  }
  const t = Math.min(1, (nm - 645) / (750 - 645));
  const r = Math.round(235 - t * 60);
  const g = Math.round(45 - t * 25);
  return `rgb(${r}, ${g}, 20)`;
}

export function getSpectrumBandName(nm: number): string {
  if (nm < 380) return 'Ultravjollcë (UV)';
  if (nm < 435) return 'Vjollcë';
  if (nm < 490) return 'Kaltër';
  if (nm < 520) return 'Cian';
  if (nm < 565) return 'Gjelbër';
  if (nm < 595) return 'Verdhë';
  if (nm < 635) return 'Portokalli';
  return 'Kuqe';
}

export function computePhotoelectric(
  materialId: string,
  wavelengthNm: number,
  intensityPct: number,
  anodeVoltageV: number
): PhysicsState {
  const mat = getMaterialById(materialId);
  const frequencyHz = SPEED_OF_LIGHT / (wavelengthNm * 1e-9);
  const frequency1e14Hz = frequencyHz / 1e14;
  const photonEnergyEv = HC_EV_NM / wavelengthNm;
  const workFunctionEv = mat.workFunctionEv;
  const thresholdWavelengthNm = HC_EV_NM / workFunctionEv;

  const emitsElectrons = intensityPct > 0 && photonEnergyEv > workFunctionEv;
  const maxKineticEnergyEv = emitsElectrons ? photonEnergyEv - workFunctionEv : 0;
  const stoppingPotentialV = maxKineticEnergyEv; // since K_max [eV] = e * U0 [V]
  const maxVelocityKmS = emitsElectrons
    ? Math.sqrt((2 * maxKineticEnergyEv * ELEMENTARY_CHARGE) / ELECTRON_MASS) / 1000
    : 0;

  let photocurrentNa = 0;
  const electronsReachAnode = emitsElectrons && anodeVoltageV > -stoppingPotentialV + 0.001;

  if (electronsReachAnode) {
    // Saturation current proportional to photon flux (intensity %)
    const iSat = intensityPct * 1.0; // up to 100 nA at 100% intensity
    const deltaU = anodeVoltageV + stoppingPotentialV;
    // Smooth saturation characteristic curve matching realistic phototube I(U)
    const factor = Math.tanh(deltaU / 1.03);
    photocurrentNa = Math.max(0, iSat * factor);
  }

  return {
    frequencyHz,
    frequency1e14Hz,
    photonEnergyEv,
    workFunctionEv,
    thresholdWavelengthNm,
    emitsElectrons,
    maxKineticEnergyEv,
    stoppingPotentialV,
    maxVelocityKmS,
    photocurrentNa,
    electronsReachAnode,
    wavelengthColor: wavelengthToColor(wavelengthNm),
    spectrumBand: getSpectrumBandName(wavelengthNm),
  };
}

export interface LinearFit {
  slope: number; // V / (10^14 Hz)
  intercept: number; // V
  estimatedPlanckH: number; // J·s
  estimatedWorkFunctionEv: number; // eV
  rSquared: number;
}

export function fitStoppingPotentialLine(
  points: { frequency1e14Hz: number; u0V: number }[]
): LinearFit | null {
  if (points.length < 2) return null;
  const n = points.length;
  let sumX = 0;
  let sumY = 0;
  let sumXY = 0;
  let sumXX = 0;

  for (const p of points) {
    sumX += p.frequency1e14Hz;
    sumY += p.u0V;
    sumXY += p.frequency1e14Hz * p.u0V;
    sumXX += p.frequency1e14Hz * p.frequency1e14Hz;
  }

  const denom = n * sumXX - sumX * sumX;
  if (Math.abs(denom) < 1e-9) return null;

  const slope = (n * sumXY - sumX * sumY) / denom;
  const intercept = (sumY - slope * sumX) / n;

  const meanY = sumY / n;
  let ssTot = 0;
  let ssRes = 0;
  for (const p of points) {
    const pred = slope * p.frequency1e14Hz + intercept;
    ssTot += (p.u0V - meanY) ** 2;
    ssRes += (p.u0V - pred) ** 2;
  }
  const rSquared = ssTot > 1e-12 ? Math.max(0, 1 - ssRes / ssTot) : 1;

  // U0 = (h/e) * f - phi/e  =>  slope [V / 1e14 Hz] = (h / e) * 1e14
  const estimatedPlanckH = (slope * ELEMENTARY_CHARGE) / 1e14;
  const estimatedWorkFunctionEv = -intercept;

  return {
    slope,
    intercept,
    estimatedPlanckH,
    estimatedWorkFunctionEv,
    rSquared,
  };
}

export function formatDecimalSq(value: number, decimals = 2): string {
  return value.toFixed(decimals).replace('.', ',');
}
