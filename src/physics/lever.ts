export const GRAVITY_G = 10; // N/kg (standard Grade 6 value: 100 g = 1,0 N)
export const MYSTERY_PACKAGE_MASS_G = 350; // 350 g => 3,5 N
export const MAX_TILT_DEG = 18;

export interface LeverPhysicsState {
  effectiveLeftMassG: number;
  leftForceN: number; // F1 (N)
  rightForceN: number; // F2 (N)
  leftMomentNcm: number; // M1 = F1 * d1 (N·cm)
  rightMomentNcm: number; // M2 = F2 * d2 (N·cm)
  leftMomentNm: number; // M1 (N·m)
  rightMomentNm: number; // M2 (N·m)
  netMomentNcm: number; // M2 - M1 (positive = tilts clockwise/right down)
  isBalanced: boolean;
  targetAngleDeg: number; // 0 when balanced or locked; otherwise smooth tilt up to ±18°
  mechanicalAdvantage: number; // K = F1 / F2
}

export function computeLever(
  leftMassG: number,
  useMysteryMass: boolean,
  leftArmCm: number,
  rightMassG: number,
  rightArmCm: number,
  isLocked: boolean
): LeverPhysicsState {
  const effectiveLeftMassG = useMysteryMass ? MYSTERY_PACKAGE_MASS_G : leftMassG;
  const leftForceN = (effectiveLeftMassG / 1000) * GRAVITY_G;
  const rightForceN = (rightMassG / 1000) * GRAVITY_G;

  const leftMomentNcm = leftForceN * leftArmCm;
  const rightMomentNcm = rightForceN * rightArmCm;
  const leftMomentNm = leftMomentNcm / 100;
  const rightMomentNm = rightMomentNcm / 100;

  // Positive netMoment => clockwise rotation (right side goes down, left side goes up)
  const netMomentNcm = rightMomentNcm - leftMomentNcm;
  const isBalanced = Math.abs(netMomentNcm) < 0.05;

  let targetAngleDeg = 0;
  if (!isLocked && !isBalanced) {
    // Realistic pendulum-beam restoring torque (center of mass slightly below pivot)
    // Small imbalance tilts gently; large imbalance reaches bumper stop at ±18°
    const rawDeg = Math.atan(netMomentNcm / 28) * (180 / Math.PI) * 0.42;
    const signedMin = Math.sign(netMomentNcm) * Math.max(3.5, Math.abs(rawDeg));
    targetAngleDeg = Math.max(-MAX_TILT_DEG, Math.min(MAX_TILT_DEG, signedMin));
  }

  const mechanicalAdvantage = rightForceN > 0 ? leftForceN / rightForceN : 0;

  return {
    effectiveLeftMassG,
    leftForceN,
    rightForceN,
    leftMomentNcm,
    rightMomentNcm,
    leftMomentNm,
    rightMomentNm,
    netMomentNcm,
    isBalanced,
    targetAngleDeg,
    mechanicalAdvantage,
  };
}
