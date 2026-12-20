import { useEffect, useRef } from 'react';
import { useDigitalMicroscopeStore } from '../store/useDigitalMicroscopeStore';
import {
  computeDigitalMicroscope,
  DIGITAL_OBJECTIVES,
} from '../physics/digitalMicroscope';

export function DigitalMicroscopePlots() {
  const sharpCanvasRef = useRef<HTMLCanvasElement>(null);
  const fovCanvasRef = useRef<HTMLCanvasElement>(null);

  const specimenId = useDigitalMicroscopeStore((s) => s.specimenId);
  const objectiveIndex = useDigitalMicroscopeStore((s) => s.objectiveIndex);
  const focusMm = useDigitalMicroscopeStore((s) => s.focusMm);
  const ledPct = useDigitalMicroscopeStore((s) => s.ledPct);
  const points = useDigitalMicroscopeStore((s) => s.points);

  const phys = computeDigitalMicroscope(specimenId, objectiveIndex, focusMm, ledPct);

  // 1. Sharpness (%) vs. Focus (mm) Gaussian curve for the active objective
  useEffect(() => {
    const canvas = sharpCanvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    const w = 328;
    const h = 162;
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

    const xMin = 0.5;
    const xMax = 2.4;
    const toX = (f: number) => padL + ((f - xMin) / (xMax - xMin)) * plotW;
    const toY = (s: number) => padT + plotH - (s / 100) * plotH;

    // Grid
    ctx.strokeStyle = '#eef1f7';
    ctx.lineWidth = 1;
    for (let s = 0; s <= 100; s += 25) {
      const y = toY(s);
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(padL + plotW, y);
      ctx.stroke();
    }
    for (let f = 0.5; f <= 2.5; f += 0.5) {
      if (f > xMax) continue;
      const x = toX(f);
      ctx.beginPath();
      ctx.moveTo(x, padT);
      ctx.lineTo(x, padT + plotH);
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
    for (let s = 0; s <= 100; s += 25) {
      ctx.fillText(`${s}%`, padL - 5, toY(s));
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (const f of [0.5, 1.0, 1.5, 2.0, 2.4]) {
      ctx.fillText(f.toFixed(1), toX(f), padT + plotH + 5);
    }

    // Labels
    ctx.fillStyle = '#334155';
    ctx.font = '600 10px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('Mprehtësia', padL + 4, padT + 4);
    ctx.textAlign = 'right';
    ctx.fillText('Z (mm)', padL + plotW, padT + plotH - 12);

    // Gaussian sharpness curve for current objective
    const obj = phys.objective;
    ctx.strokeStyle = '#4f46e5';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i <= 120; i++) {
      const f = xMin + (i / 120) * (xMax - xMin);
      const norm = Math.abs(f - obj.optimalFocusMm) / obj.depthOfFieldMm;
      const sharp = Math.exp(-0.5 * norm * norm) * 100;
      const px = toX(f);
      const py = toY(sharp);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    // Shaded area under optimal focus peak
    ctx.fillStyle = 'rgba(79, 70, 229, 0.08)';
    ctx.lineTo(toX(xMax), toY(0));
    ctx.lineTo(toX(xMin), toY(0));
    ctx.closePath();
    ctx.fill();

    // Optimal focus dashed marker
    ctx.strokeStyle = 'rgba(16, 185, 129, 0.65)';
    ctx.setLineDash([3, 3]);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(toX(obj.optimalFocusMm), toY(0));
    ctx.lineTo(toX(obj.optimalFocusMm), toY(100));
    ctx.stroke();
    ctx.setLineDash([]);

    // Current live point
    const cx = toX(focusMm);
    const cy = toY(phys.sharpnessPct);
    ctx.fillStyle = phys.sharpnessPct >= 90 ? '#16a34a' : '#f59e0b';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }, [phys, focusMm]);

  // 2. Field of View (μm) vs. Total Magnification (40× .. 1000×)
  useEffect(() => {
    const canvas = fovCanvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    const w = 328;
    const h = 162;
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

    const mMin = 0;
    const mMax = 1050;
    const fovMax = 1050;

    const toX = (m: number) => padL + (Math.min(mMax, m) / mMax) * plotW;
    const toY = (f: number) => padT + plotH - (Math.min(fovMax, f) / fovMax) * plotH;

    // Grid
    ctx.strokeStyle = '#eef1f7';
    ctx.lineWidth = 1;
    for (let f = 0; f <= 1000; f += 250) {
      const y = toY(f);
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(padL + plotW, y);
      ctx.stroke();
    }
    for (let m = 0; m <= 1000; m += 200) {
      const x = toX(m);
      ctx.beginPath();
      ctx.moveTo(x, padT);
      ctx.lineTo(x, padT + plotH);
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
    for (let f = 0; f <= 1000; f += 250) {
      ctx.fillText(`${f}`, padL - 5, toY(f));
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (let m = 0; m <= 1000; m += 200) {
      ctx.fillText(`${m}×`, toX(m), padT + plotH + 5);
    }

    ctx.fillStyle = '#334155';
    ctx.font = '600 10px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    ctx.fillText('FOV (μm)', padL, padT - 4);
    ctx.textAlign = 'right';
    ctx.fillText('M', padL + plotW, padT + plotH - 6);

    // Theoretical inverse curve FOV = 40000 / M
    ctx.strokeStyle = 'rgba(14, 165, 233, 0.52)';
    ctx.setLineDash([4, 3]);
    ctx.lineWidth = 1.75;
    ctx.beginPath();
    for (let m = 38; m <= 1020; m += 10) {
      const f = 40000 / m;
      const px = toX(m);
      const py = toY(f);
      if (m === 38) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.setLineDash([]);

    // Objective markers
    for (const o of DIGITAL_OBJECTIVES) {
      ctx.fillStyle = 'rgba(100, 116, 139, 0.45)';
      ctx.beginPath();
      ctx.arc(toX(o.totalMag), toY(o.fovUm), 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Recorded points
    for (const pt of points) {
      ctx.fillStyle = '#4f46e5';
      ctx.beginPath();
      ctx.arc(toX(pt.totalMag), toY(pt.fovUm), 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Active live marker
    ctx.fillStyle = '#0284c7';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(toX(phys.totalMag), toY(phys.fovUm), 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }, [phys, points]);

  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-2.5">
        <div className="mb-1 flex items-center justify-between text-[11px] font-semibold text-slate-700">
          <span>Mprehtësia (%) kundrejt fokusit Z</span>
          <span className="font-mono text-indigo-600">{phys.objective.label}</span>
        </div>
        <canvas ref={sharpCanvasRef} className="h-[162px] w-full rounded-lg border border-slate-200/80" />
      </div>

      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-2.5">
        <div className="mb-1 flex items-center justify-between text-[11px] font-semibold text-slate-700">
          <span>Fusha e pamjes FOV kundrejt M</span>
          <span className="font-mono text-sky-600">FOV ∝ 1/M</span>
        </div>
        <canvas ref={fovCanvasRef} className="h-[162px] w-full rounded-lg border border-slate-200/80" />
      </div>
    </div>
  );
}
