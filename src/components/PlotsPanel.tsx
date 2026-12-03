import { useEffect, useRef } from 'react';
import { useLabStore } from '../store/useLabStore';
import {
  computePhotoelectric,
  fitStoppingPotentialLine,
  formatDecimalSq,
} from '../physics/photoelectric';

export function PlotsPanel() {
  const iuCanvasRef = useRef<HTMLCanvasElement>(null);
  const u0CanvasRef = useRef<HTMLCanvasElement>(null);

  const materialId = useLabStore((s) => s.materialId);
  const wavelengthNm = useLabStore((s) => s.wavelengthNm);
  const intensityPct = useLabStore((s) => s.intensityPct);
  const anodeVoltageV = useLabStore((s) => s.anodeVoltageV);
  const iuPoints = useLabStore((s) => s.iuPoints);
  const u0Points = useLabStore((s) => s.u0Points);

  const phys = computePhotoelectric(materialId, wavelengthNm, intensityPct, anodeVoltageV);
  const fit = fitStoppingPotentialLine(u0Points);

  // 1. Draw I(U) Plot
  useEffect(() => {
    const canvas = iuCanvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    const w = 328;
    const h = 178;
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

    const uMin = -5;
    const uMax = 5;
    const iMin = 0;
    const iMax = 130;

    const toX = (u: number) => padL + ((u - uMin) / (uMax - uMin)) * plotW;
    const toY = (i: number) => padT + plotH - ((i - iMin) / (iMax - iMin)) * plotH;

    // Grid lines
    ctx.strokeStyle = '#eef1f7';
    ctx.lineWidth = 1;
    for (let u = -5; u <= 5; u += 1) {
      const x = toX(u);
      ctx.beginPath();
      ctx.moveTo(x, padT);
      ctx.lineTo(x, padT + plotH);
      ctx.stroke();
    }
    for (let i = 0; i <= 130; i += 26) {
      const y = toY(i);
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(padL + plotW, y);
      ctx.stroke();
    }

    // Axes
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1.25;
    // X axis (I = 0)
    ctx.beginPath();
    ctx.moveTo(padL, toY(0));
    ctx.lineTo(padL + plotW, toY(0));
    ctx.stroke();
    // Y axis (U = 0)
    ctx.beginPath();
    ctx.moveTo(toX(0), padT);
    ctx.lineTo(toX(0), padT + plotH);
    ctx.stroke();

    // Axis ticks & labels
    ctx.fillStyle = '#64748b';
    ctx.font = '10px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (let i = 0; i <= 130; i += 26) {
      ctx.fillText(`${i}`, padL - 5, toY(i));
    }

    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (const u of [-5, -2.5, 0, 2.5, 5]) {
      ctx.fillText(`${u}`.replace('.', ','), toX(u), padT + plotH + 5);
    }

    ctx.fillStyle = '#334155';
    ctx.font = '600 10px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('I (nA)', padL + 4, padT + 4);
    ctx.textAlign = 'right';
    ctx.fillText('U (V)', padL + plotW, padT + plotH - 12);

    // Subtle live theoretical curve for current settings
    ctx.strokeStyle = 'rgba(79, 70, 229, 0.28)';
    ctx.setLineDash([4, 3]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let step = 0; step <= 100; step++) {
      const u = uMin + (step / 100) * (uMax - uMin);
      const p = computePhotoelectric(materialId, wavelengthNm, intensityPct, u);
      const x = toX(u);
      const y = toY(Math.min(iMax, p.photocurrentNa));
      if (step === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.setLineDash([]);

    // Recorded I(U) points
    for (const pt of iuPoints) {
      const x = toX(pt.voltageV);
      const y = toY(Math.min(iMax, pt.currentNa));
      ctx.fillStyle = '#4f46e5';
      ctx.beginPath();
      ctx.arc(x, y, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    // Live current operating point
    const curX = toX(anodeVoltageV);
    const curY = toY(Math.min(iMax, phys.photocurrentNa));
    ctx.fillStyle = '#10b981';
    ctx.beginPath();
    ctx.arc(curX, curY, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#064e3b';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }, [materialId, wavelengthNm, intensityPct, anodeVoltageV, iuPoints, phys.photocurrentNa]);

  // 2. Draw U0(f) Plot
  useEffect(() => {
    const canvas = u0CanvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    const w = 328;
    const h = 178;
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

    const fMin = 3;
    const fMax = 20; // x10^14 Hz
    const uMin = 0;
    const uMax = 6;

    const toX = (f: number) => padL + ((f - fMin) / (fMax - fMin)) * plotW;
    const toY = (u: number) => padT + plotH - ((u - uMin) / (uMax - uMin)) * plotH;

    // Grid
    ctx.strokeStyle = '#eef1f7';
    ctx.lineWidth = 1;
    for (let f = 4; f <= 20; f += 2) {
      const x = toX(f);
      ctx.beginPath();
      ctx.moveTo(x, padT);
      ctx.lineTo(x, padT + plotH);
      ctx.stroke();
    }
    for (let u = 0; u <= 6; u += 1) {
      const y = toY(u);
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
    for (let u = 0; u <= 6; u += 1) {
      ctx.fillText(`${u}`, padL - 5, toY(u));
    }

    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (let f = 4; f <= 20; f += 4) {
      ctx.fillText(`${f}`, toX(f), padT + plotH + 5);
    }

    ctx.fillStyle = '#334155';
    ctx.font = '600 10px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('U0 (V)', padL + 4, padT + 4);
    ctx.textAlign = 'right';
    ctx.fillText('f (×10¹⁴ Hz)', padL + plotW, padT + plotH - 12);

    // Linear regression fit line if >= 2 points
    if (fit) {
      const fStart = Math.max(fMin, -fit.intercept / fit.slope);
      const yStart = fit.slope * fStart + fit.intercept;
      const yEnd = fit.slope * fMax + fit.intercept;

      ctx.strokeStyle = '#4f46e5';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(toX(fStart), toY(Math.max(uMin, Math.min(uMax, yStart))));
      ctx.lineTo(toX(fMax), toY(Math.max(uMin, Math.min(uMax, yEnd))));
      ctx.stroke();
    }

    // Recorded U0(f) points
    for (const pt of u0Points) {
      const x = toX(pt.frequency1e14Hz);
      const y = toY(Math.min(uMax, pt.u0V));
      ctx.fillStyle = '#7c3aed';
      ctx.beginPath();
      ctx.arc(x, y, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
  }, [u0Points, fit]);

  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-slate-200 bg-white p-2.5 shadow-2xs">
        <div className="mb-1 flex items-center justify-between text-[11px] font-semibold text-slate-600">
          <span>Grafiku i rrymës sipas tensionit</span>
          <span className="font-normal text-slate-400">{iuPoints.length} pika</span>
        </div>
        <canvas
          ref={iuCanvasRef}
          className="h-[178px] w-full rounded-md"
          aria-label="Grafiku i rrymës sipas tensionit"
        />
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-2.5 shadow-2xs">
        <div className="mb-1 flex items-center justify-between text-[11px] font-semibold text-slate-600">
          <span>Grafiku i tensionit ndalues sipas frekuencës</span>
          <span className="font-normal text-slate-400">{u0Points.length} pika</span>
        </div>
        <canvas
          ref={u0CanvasRef}
          className="h-[178px] w-full rounded-md"
          aria-label="Grafiku i tensionit ndalues sipas frekuencës"
        />
        {fit && (
          <div className="mt-2 rounded-lg bg-indigo-50/80 px-2.5 py-1.5 text-[11px] text-indigo-950">
            <div className="flex items-center justify-between">
              <span className="font-medium">Konstantja e Plankut (fit):</span>
              <span className="font-mono font-semibold">
                h ≈ {formatDecimalSq(fit.estimatedPlanckH * 1e34, 2)} × 10⁻³⁴ J·s
              </span>
            </div>
            <div className="flex items-center justify-between text-indigo-800/90">
              <span>Puna e daljes (fit):</span>
              <span className="font-mono">
                φ ≈ {formatDecimalSq(Math.max(0, fit.estimatedWorkFunctionEv), 2)} eV
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
