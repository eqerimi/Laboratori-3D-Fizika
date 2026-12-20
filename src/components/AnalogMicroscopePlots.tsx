import { useEffect, useRef } from 'react';
import { useAnalogMicroscopeStore } from '../store/useAnalogMicroscopeStore';
import { computeAnalogMicroscope } from '../physics/analogMicroscope';

export function AnalogMicroscopePlots() {
  const dofCanvasRef = useRef<HTMLCanvasElement>(null);
  const fovCanvasRef = useRef<HTMLCanvasElement>(null);

  const specimenId = useAnalogMicroscopeStore((s) => s.specimenId);
  const objectiveIndex = useAnalogMicroscopeStore((s) => s.objectiveIndex);
  const eyepieceIndex = useAnalogMicroscopeStore((s) => s.eyepieceIndex);
  const focusMm = useAnalogMicroscopeStore((s) => s.focusMm);
  const irisPct = useAnalogMicroscopeStore((s) => s.irisPct);
  const lightPct = useAnalogMicroscopeStore((s) => s.lightPct);
  const points = useAnalogMicroscopeStore((s) => s.points);

  const phys = computeAnalogMicroscope(
    specimenId,
    objectiveIndex,
    eyepieceIndex,
    focusMm,
    irisPct,
    lightPct
  );

  // 1. Sharpness (%) vs. Focus Z — shows how Iris Diaphragm widens Depth of Field
  useEffect(() => {
    const canvas = dofCanvasRef.current;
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
    const padT = 18;
    const padB = 26;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;

    const xMin = 0.5;
    const xMax = 2.4;
    const toX = (f: number) => padL + ((f - xMin) / (xMax - xMin)) * plotW;
    const toY = (s: number) => padT + plotH - (s / 100) * plotH;

    ctx.strokeStyle = '#eef1f7';
    ctx.lineWidth = 1;
    for (let s = 0; s <= 100; s += 25) {
      const y = toY(s);
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(padL + plotW, y);
      ctx.stroke();
    }
    for (const f of [0.5, 1.0, 1.5, 2.0]) {
      const x = toX(f);
      ctx.beginPath();
      ctx.moveTo(x, padT);
      ctx.lineTo(x, padT + plotH);
      ctx.stroke();
    }

    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(padL, padT);
    ctx.lineTo(padL, padT + plotH);
    ctx.lineTo(padL + plotW, padT + plotH);
    ctx.stroke();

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

    ctx.fillStyle = '#334155';
    ctx.font = '600 10px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    ctx.fillText('Mprehtësia (%)', padL, padT - 4);
    ctx.textAlign = 'right';
    ctx.fillText('Z (mm)', padL + plotW, padT + plotH - 6);

    // Reference dashed curve for fully open iris (100%)
    const obj = phys.objective;
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.7)';
    ctx.setLineDash([4, 3]);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let i = 0; i <= 120; i++) {
      const f = xMin + (i / 120) * (xMax - xMin);
      const norm = Math.abs(f - obj.optimalFocusMm) / obj.baseDepthOfFieldMm;
      const sharp = Math.exp(-0.5 * norm * norm) * 100;
      if (i === 0) ctx.moveTo(toX(f), toY(sharp));
      else ctx.lineTo(toX(f), toY(sharp));
    }
    ctx.stroke();
    ctx.setLineDash([]);

    // Active iris curve
    ctx.strokeStyle = '#0284c7';
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    for (let i = 0; i <= 120; i++) {
      const f = xMin + (i / 120) * (xMax - xMin);
      const norm = Math.abs(f - obj.optimalFocusMm) / phys.depthOfFieldMm;
      const sharp = Math.exp(-0.5 * norm * norm) * 100;
      if (i === 0) ctx.moveTo(toX(f), toY(sharp));
      else ctx.lineTo(toX(f), toY(sharp));
    }
    ctx.stroke();

    // Current dot
    ctx.fillStyle = phys.sharpnessPct >= 90 ? '#16a34a' : '#f59e0b';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(toX(focusMm), toY(phys.sharpnessPct), 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }, [phys, focusMm]);

  // 2. FOV (μm) vs Total Magnification M_tot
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
    const padT = 18;
    const padB = 26;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;

    const mMax = 1650;
    const fovMax = 1800;

    const toX = (m: number) => padL + (Math.min(mMax, m) / mMax) * plotW;
    const toY = (f: number) => padT + plotH - (Math.min(fovMax, f) / fovMax) * plotH;

    ctx.strokeStyle = '#eef1f7';
    ctx.lineWidth = 1;
    for (let f = 0; f <= 1600; f += 400) {
      const y = toY(f);
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(padL + plotW, y);
      ctx.stroke();
    }
    for (let m = 0; m <= 1600; m += 400) {
      const x = toX(m);
      ctx.beginPath();
      ctx.moveTo(x, padT);
      ctx.lineTo(x, padT + plotH);
      ctx.stroke();
    }

    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(padL, padT);
    ctx.lineTo(padL, padT + plotH);
    ctx.lineTo(padL + plotW, padT + plotH);
    ctx.stroke();

    ctx.fillStyle = '#64748b';
    ctx.font = '10px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (let f = 0; f <= 1600; f += 400) {
      ctx.fillText(`${f}`, padL - 5, toY(f));
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (let m = 0; m <= 1600; m += 400) {
      ctx.fillText(`${m}×`, toX(m), padT + plotH + 5);
    }

    ctx.fillStyle = '#334155';
    ctx.font = '600 10px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    ctx.fillText('FOV (μm)', padL, padT - 4);
    ctx.textAlign = 'right';
    ctx.fillText('M_tot', padL + plotW, padT + plotH - 6);

    // Theoretical inverse curve
    ctx.strokeStyle = 'rgba(14, 165, 233, 0.5)';
    ctx.setLineDash([4, 3]);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let m = 25; m <= 1600; m += 15) {
      const f = 39600 / m;
      if (m === 25) ctx.moveTo(toX(m), toY(f));
      else ctx.lineTo(toX(m), toY(f));
    }
    ctx.stroke();
    ctx.setLineDash([]);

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
          <span>Thellësia e fokusit (Diafragma {irisPct}%)</span>
          <span className="font-mono text-sky-600">{phys.objective.label}</span>
        </div>
        <canvas ref={dofCanvasRef} className="h-[162px] w-full rounded-lg border border-slate-200/80" />
      </div>

      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-2.5">
        <div className="mb-1 flex items-center justify-between text-[11px] font-semibold text-slate-700">
          <span>Fusha e pamjes FOV kundrejt M_tot</span>
          <span className="font-mono text-indigo-600">FOV ∝ 1/M</span>
        </div>
        <canvas ref={fovCanvasRef} className="h-[162px] w-full rounded-lg border border-slate-200/80" />
      </div>
    </div>
  );
}
