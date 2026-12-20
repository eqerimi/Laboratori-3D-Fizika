import { useEffect, useRef } from 'react';
import { useHookeStore } from '../store/useHookeStore';
import {
  computeHooke,
  fitHookeStiffness,
  getSpringById,
  NATURAL_LENGTH_CM,
} from '../physics/hooke';
import { formatDecimalSq } from '../physics/photoelectric';

export function HookePlots() {
  const fxCanvasRef = useRef<HTMLCanvasElement>(null);
  const lfCanvasRef = useRef<HTMLCanvasElement>(null);

  const springId = useHookeStore((s) => s.springId);
  const massG = useHookeStore((s) => s.massG);
  const points = useHookeStore((s) => s.points);

  const spring = getSpringById(springId);
  const phys = computeHooke(springId, massG);
  const fittedK = fitHookeStiffness(points);

  // 1. Draw F(Δx) — Hooke's Law Line through Origin (Δx: 0..20 cm, F: 0..5 N)
  useEffect(() => {
    const canvas = fxCanvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    const w = 328;
    const h = 172;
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

    const xMax = 20; // cm
    const fMax = 5; // N

    const toX = (dx: number) => padL + (Math.min(xMax, dx) / xMax) * plotW;
    const toY = (f: number) => padT + plotH - (Math.min(fMax, f) / fMax) * plotH;

    // Grid
    ctx.strokeStyle = '#eef1f7';
    ctx.lineWidth = 1;
    for (let dx = 0; dx <= 20; dx += 4) {
      const x = toX(dx);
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
    for (let dx = 0; dx <= 20; dx += 4) {
      ctx.fillText(`${dx}`, toX(dx), padT + plotH + 5);
    }

    ctx.fillStyle = '#334155';
    ctx.font = '600 10px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('F (N)', padL + 4, padT + 4);
    ctx.textAlign = 'right';
    ctx.fillText('Δx (cm)', padL + plotW, padT + plotH - 12);

    // Dashed theoretical line F = k * Δx (hidden for Mystery Spring ? X)
    if (!spring.isMystery) {
      ctx.strokeStyle = 'rgba(16, 185, 129, 0.36)';
      ctx.setLineDash([4, 3]);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(toX(0), toY(0));
      const endDx = Math.min(xMax, fMax / spring.kNcm);
      ctx.lineTo(toX(endDx), toY(endDx * spring.kNcm));
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Recorded points
    for (const pt of points) {
      ctx.fillStyle = '#4f46e5';
      ctx.beginPath();
      ctx.arc(toX(pt.extensionCm), toY(pt.forceN), 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    // Live operating dot
    ctx.fillStyle = '#10b981';
    ctx.beginPath();
    ctx.arc(toX(phys.extensionCm), toY(phys.forceN), 4.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#064e3b';
    ctx.lineWidth = 1.1;
    ctx.stroke();
  }, [spring.isMystery, spring.kNcm, phys.extensionCm, phys.forceN, points]);

  // 2. Draw L(F) — Total Spring Length vs Force (F: 0..5 N, L: 0..36 cm, intercept at L0 = 12 cm!)
  useEffect(() => {
    const canvas = lfCanvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    const w = 328;
    const h = 172;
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

    const fMax = 5;
    const lMax = 36;

    const toX = (f: number) => padL + (Math.min(fMax, f) / fMax) * plotW;
    const toY = (l: number) => padT + plotH - (Math.min(lMax, l) / lMax) * plotH;

    // Grid
    ctx.strokeStyle = '#eef1f7';
    ctx.lineWidth = 1;
    for (let f = 0; f <= 5; f += 1) {
      const x = toX(f);
      ctx.beginPath();
      ctx.moveTo(x, padT);
      ctx.lineTo(x, padT + plotH);
      ctx.stroke();
    }
    for (let l = 0; l <= 36; l += 6) {
      const y = toY(l);
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(padL + plotW, y);
      ctx.stroke();
    }

    // Highlight L0 = 12 cm horizontal baseline
    ctx.strokeStyle = 'rgba(220, 38, 38, 0.35)';
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(padL, toY(NATURAL_LENGTH_CM));
    ctx.lineTo(padL + plotW, toY(NATURAL_LENGTH_CM));
    ctx.stroke();
    ctx.setLineDash([]);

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
    for (let l = 0; l <= 36; l += 12) {
      ctx.fillStyle = l === 12 ? '#dc2626' : '#64748b';
      ctx.fillText(`${l}`, padL - 5, toY(l));
    }

    ctx.fillStyle = '#64748b';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (let f = 0; f <= 5; f += 1) {
      ctx.fillText(`${f}`, toX(f), padT + plotH + 5);
    }

    ctx.fillStyle = '#334155';
    ctx.font = '600 10px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('L (cm)', padL + 4, padT + 4);
    ctx.textAlign = 'right';
    ctx.fillText('F (N)', padL + plotW, padT + plotH - 12);

    // Theoretical L = L0 + F / k (hidden for Mystery Spring ? X)
    if (!spring.isMystery) {
      ctx.strokeStyle = 'rgba(124, 58, 237, 0.35)';
      ctx.setLineDash([4, 3]);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(toX(0), toY(NATURAL_LENGTH_CM));
      ctx.lineTo(toX(fMax), toY(NATURAL_LENGTH_CM + fMax / spring.kNcm));
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Recorded points
    for (const pt of points) {
      ctx.fillStyle = '#7c3aed';
      ctx.beginPath();
      ctx.arc(toX(pt.forceN), toY(pt.totalLengthCm), 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    // Live operating dot
    ctx.fillStyle = '#0ea5e9';
    ctx.beginPath();
    ctx.arc(toX(phys.forceN), toY(phys.totalLengthCm), 4.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0c4a6e';
    ctx.lineWidth = 1.1;
    ctx.stroke();
  }, [spring.isMystery, spring.kNcm, phys.forceN, phys.totalLengthCm, points]);

  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-slate-200 bg-white p-2.5 shadow-2xs">
        <div className="mb-1 flex items-center justify-between text-[11px] font-semibold text-slate-600">
          <span>Grafiku F(Δx) — Ligji i Hukut</span>
          <span className="font-normal text-slate-400">{points.length} pika</span>
        </div>
        <canvas
          ref={fxCanvasRef}
          className="h-[172px] w-full rounded-md"
          aria-label="Grafiku i forcës sipas zgjatjes Δx"
        />
        {fittedK !== null && (
          <div className="mt-1.5 rounded-lg bg-emerald-50 px-2.5 py-1 text-[11px] text-emerald-900">
            Pjerrësia e drejtëzës k = F / Δx ≈{' '}
            <strong className="font-mono">{formatDecimalSq(fittedK, 2)} N/cm</strong>
          </div>
        )}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-2.5 shadow-2xs">
        <div className="mb-1 flex items-center justify-between text-[11px] font-semibold text-slate-600">
          <span>Grafiku L(F) — Gjatësia e plotë (nis nga L₀ = 12 cm)</span>
          <span className="font-normal text-slate-400">{points.length} pika</span>
        </div>
        <canvas
          ref={lfCanvasRef}
          className="h-[172px] w-full rounded-md"
          aria-label="Grafiku i gjatësisë së plotë L sipas forcës"
        />
      </div>
    </div>
  );
}
