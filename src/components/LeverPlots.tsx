import { useEffect, useRef } from 'react';
import { useLeverStore } from '../store/useLeverStore';
import { computeLever } from '../physics/lever';

export function LeverPlots() {
  const fdCanvasRef = useRef<HTMLCanvasElement>(null);
  const mmCanvasRef = useRef<HTMLCanvasElement>(null);

  const leftMassG = useLeverStore((s) => s.leftMassG);
  const useMysteryMass = useLeverStore((s) => s.useMysteryMass);
  const leftArmCm = useLeverStore((s) => s.leftArmCm);
  const rightMassG = useLeverStore((s) => s.rightMassG);
  const rightArmCm = useLeverStore((s) => s.rightArmCm);
  const isLocked = useLeverStore((s) => s.isLocked);
  const points = useLeverStore((s) => s.points);

  const phys = computeLever(
    leftMassG,
    useMysteryMass,
    leftArmCm,
    rightMassG,
    rightArmCm,
    isLocked
  );

  // 1. Draw F2(d2) Inverse Proportionality Curve
  useEffect(() => {
    const canvas = fdCanvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    const w = 328;
    const h = 174;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.scale(dpr, dpr);

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);

    const padL = 38;
    const padR = 14;
    const padT = 16;
    const padB = 26;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;

    const dMax = 50;
    const fMax = 5;

    const toX = (d: number) => padL + (d / dMax) * plotW;
    const toY = (f: number) => padT + plotH - (Math.min(fMax, f) / fMax) * plotH;

    // Grid
    ctx.strokeStyle = '#eef1f7';
    ctx.lineWidth = 1;
    for (let d = 0; d <= 50; d += 10) {
      const x = toX(d);
      ctx.beginPath();
      ctx.moveTo(x, padT);
      ctx.lineTo(x, padT + plotH);
      ctx.stroke();
    }
    for (let f = 0; f <= 5; f += 1) {
      const y = toY(f);
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(padL + plotW, y);
      ctx.stroke();
    }

    // Axes
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(padL, padT);
    ctx.lineTo(padL, padT + plotH);
    ctx.lineTo(padL + plotW, padT + plotH);
    ctx.stroke();

    // Ticks
    ctx.fillStyle = '#64748b';
    ctx.font = '10px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (let f = 0; f <= 5; f += 1) {
      ctx.fillText(`${f}`, padL - 5, toY(f));
    }

    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (let d = 0; d <= 50; d += 10) {
      ctx.fillText(`${d}`, toX(d), padT + plotH + 5);
    }

    ctx.fillStyle = '#334155';
    ctx.font = '600 10px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('F₂ (N)', padL + 4, padT + 4);
    ctx.textAlign = 'right';
    ctx.fillText('d₂ (cm)', padL + plotW, padT + plotH - 12);

    // Dashed theoretical equilibrium hyperbola F2 = M1 / d2 (hidden when mystery mass is active)
    if (!useMysteryMass && phys.leftMomentNcm > 0) {
      ctx.strokeStyle = 'rgba(79, 70, 229, 0.32)';
      ctx.setLineDash([4, 3]);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      let started = false;
      for (let d = 5; d <= 50; d += 1) {
        const reqF = phys.leftMomentNcm / d;
        if (reqF <= fMax) {
          const x = toX(d);
          const y = toY(reqF);
          if (!started) {
            ctx.moveTo(x, y);
            started = true;
          } else {
            ctx.lineTo(x, y);
          }
        }
      }
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Recorded equilibrium points
    for (const pt of points) {
      ctx.fillStyle = '#4f46e5';
      ctx.beginPath();
      ctx.arc(toX(pt.rightArmCm), toY(pt.rightForceN), 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    // Live operating point (d2, F2)
    ctx.fillStyle = phys.isBalanced ? '#10b981' : '#f59e0b';
    ctx.beginPath();
    ctx.arc(toX(rightArmCm), toY(phys.rightForceN), 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.1;
    ctx.stroke();
  }, [phys.leftMomentNcm, phys.rightForceN, phys.isBalanced, rightArmCm, useMysteryMass, points]);

  // 2. Draw M2 vs M1 Equilibrium Identity Line
  useEffect(() => {
    const canvas = mmCanvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    const w = 328;
    const h = 174;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.scale(dpr, dpr);

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);

    const padL = 42;
    const padR = 14;
    const padT = 16;
    const padB = 26;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;

    const mMax = 250; // N·cm

    const toX = (m1: number) => padL + (Math.min(mMax, m1) / mMax) * plotW;
    const toY = (m2: number) => padT + plotH - (Math.min(mMax, m2) / mMax) * plotH;

    // Grid
    ctx.strokeStyle = '#eef1f7';
    ctx.lineWidth = 1;
    for (let m = 0; m <= 250; m += 50) {
      const x = toX(m);
      const y = toY(m);
      ctx.beginPath();
      ctx.moveTo(x, padT);
      ctx.lineTo(x, padT + plotH);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(padL + plotW, y);
      ctx.stroke();
    }

    // Axes
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(padL, padT);
    ctx.lineTo(padL, padT + plotH);
    ctx.lineTo(padL + plotW, padT + plotH);
    ctx.stroke();

    // Ticks
    ctx.fillStyle = '#64748b';
    ctx.font = '10px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (let m = 0; m <= 250; m += 50) {
      ctx.fillText(`${m}`, padL - 5, toY(m));
    }

    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (let m = 0; m <= 250; m += 50) {
      ctx.fillText(`${m}`, toX(m), padT + plotH + 5);
    }

    ctx.fillStyle = '#334155';
    ctx.font = '600 10px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('M₂ (N·cm)', padL + 4, padT + 4);
    ctx.textAlign = 'right';
    ctx.fillText('M₁ (N·cm)', padL + plotW, padT + plotH - 12);

    // Dashed Law of Lever line M2 = M1
    ctx.strokeStyle = 'rgba(16, 185, 129, 0.45)';
    ctx.setLineDash([4, 3]);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(toX(0), toY(0));
    ctx.lineTo(toX(mMax), toY(mMax));
    ctx.stroke();
    ctx.setLineDash([]);

    // Recorded equilibrium points
    for (const pt of points) {
      ctx.fillStyle = '#7c3aed';
      ctx.beginPath();
      ctx.arc(toX(pt.leftMomentNcm), toY(pt.rightMomentNcm), 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    // Live operating point (only shown when known mass is used)
    if (!useMysteryMass) {
      ctx.fillStyle = phys.isBalanced ? '#10b981' : '#f59e0b';
      ctx.beginPath();
      ctx.arc(toX(phys.leftMomentNcm), toY(phys.rightMomentNcm), 4.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.1;
      ctx.stroke();
    }
  }, [phys.leftMomentNcm, phys.rightMomentNcm, phys.isBalanced, useMysteryMass, points]);

  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-slate-200 bg-white p-2.5 shadow-2xs">
        <div className="mb-1 flex items-center justify-between text-[11px] font-semibold text-slate-600">
          <span>Grafiku F₂(d₂) — Forca sipas krahut</span>
          <span className="font-normal text-slate-400">{points.length} pika</span>
        </div>
        <canvas
          ref={fdCanvasRef}
          className="h-[174px] w-full rounded-md"
          aria-label="Grafiku i forcës sipas krahut"
        />
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-2.5 shadow-2xs">
        <div className="mb-1 flex items-center justify-between text-[11px] font-semibold text-slate-600">
          <span>Grafiku M₂(M₁) — Ligji i ekuilibrit (M₁ = M₂)</span>
          <span className="font-normal text-slate-400">{points.length} pika</span>
        </div>
        <canvas
          ref={mmCanvasRef}
          className="h-[174px] w-full rounded-md"
          aria-label="Grafiku i momenteve M2 kundrejt M1"
        />
      </div>
    </div>
  );
}
