import { useEffect, useRef } from 'react';
import { useArchimedesStore } from '../store/useArchimedesStore';
import {
  ARCHIMEDES_G,
  computeArchimedes,
  getLiquidById,
} from '../physics/archimedes';

export function ArchimedesPlots() {
  const fvCanvasRef = useRef<HTMLCanvasElement>(null);
  const frCanvasRef = useRef<HTMLCanvasElement>(null);

  const bodyId = useArchimedesStore((s) => s.bodyId);
  const liquidId = useArchimedesStore((s) => s.liquidId);
  const volumeCm3 = useArchimedesStore((s) => s.volumeCm3);
  const loweringPct = useArchimedesStore((s) => s.loweringPct);
  const isReleased = useArchimedesStore((s) => s.isReleased);
  const points = useArchimedesStore((s) => s.points);

  const liquid = getLiquidById(liquidId);
  const phys = computeArchimedes(bodyId, liquidId, volumeCm3, loweringPct, isReleased);

  // 1. Draw F_A vs V_zhytur (0..250 cm³, 0..3.0 N)
  useEffect(() => {
    const canvas = fvCanvasRef.current;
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

    const vMax = 250;
    const fMax = 3.0;

    const toX = (v: number) => padL + (Math.min(vMax, v) / vMax) * plotW;
    const toY = (f: number) => padT + plotH - (Math.min(fMax, f) / fMax) * plotH;

    // Grid
    ctx.strokeStyle = '#eef1f7';
    ctx.lineWidth = 1;
    for (let v = 0; v <= 250; v += 50) {
      const x = toX(v);
      ctx.beginPath();
      ctx.moveTo(x, padT);
      ctx.lineTo(x, padT + plotH);
      ctx.stroke();
    }
    for (let f = 0; f <= 3.01; f += 0.6) {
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
    for (let f = 0; f <= 3.01; f += 1.0) {
      ctx.fillText(`${f.toFixed(0)}`, padL - 5, toY(f));
    }

    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (let v = 0; v <= 250; v += 50) {
      ctx.fillText(`${v}`, toX(v), padT + plotH + 5);
    }

    ctx.fillStyle = '#334155';
    ctx.font = '600 10px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('F_A (N)', padL + 4, padT + 4);
    ctx.textAlign = 'right';
    ctx.fillText('V_zhytur (cm³)', padL + plotW, padT + plotH - 12);

    // Theoretical line for active liquid: F_A = (rho * V / 1000) * g
    ctx.strokeStyle = 'rgba(14, 165, 233, 0.35)';
    ctx.setLineDash([4, 3]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(toX(0), toY(0));
    const maxFAt250 = ((liquid.densityGcm3 * vMax) / 1000) * ARCHIMEDES_G;
    ctx.lineTo(toX(vMax), toY(maxFAt250));
    ctx.stroke();
    ctx.setLineDash([]);

    // Recorded points
    for (const pt of points) {
      ctx.fillStyle = '#4f46e5';
      ctx.beginPath();
      ctx.arc(toX(pt.displacedVolumeCm3), toY(pt.buoyantForceN), 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    // Current operating dot
    ctx.fillStyle = '#10b981';
    ctx.beginPath();
    ctx.arc(toX(phys.displacedVolumeCm3), toY(phys.buoyantForceN), 4.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#064e3b';
    ctx.lineWidth = 1.1;
    ctx.stroke();
  }, [liquid.densityGcm3, phys.displacedVolumeCm3, phys.buoyantForceN, points]);

  // 2. Draw F_A vs rho_liquid (0.6..1.4 g/cm³, 0..3.0 N)
  useEffect(() => {
    const canvas = frCanvasRef.current;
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

    const rMin = 0.6;
    const rMax = 1.4;
    const fMax = 3.0;

    const toX = (r: number) => padL + ((r - rMin) / (rMax - rMin)) * plotW;
    const toY = (f: number) => padT + plotH - (Math.min(fMax, f) / fMax) * plotH;

    // Grid
    ctx.strokeStyle = '#eef1f7';
    ctx.lineWidth = 1;
    for (const r of [0.6, 0.8, 1.0, 1.2, 1.4]) {
      const x = toX(r);
      ctx.beginPath();
      ctx.moveTo(x, padT);
      ctx.lineTo(x, padT + plotH);
      ctx.stroke();
    }
    for (let f = 0; f <= 3.01; f += 0.6) {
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
    for (let f = 0; f <= 3.01; f += 1.0) {
      ctx.fillText(`${f.toFixed(0)}`, padL - 5, toY(f));
    }

    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (const r of [0.6, 0.8, 1.0, 1.2, 1.4]) {
      ctx.fillText(r.toFixed(1).replace('.', ','), toX(r), padT + plotH + 5);
    }

    ctx.fillStyle = '#334155';
    ctx.font = '600 10px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('F_A (N)', padL + 4, padT + 4);
    ctx.textAlign = 'right';
    ctx.fillText('ρ_lëng (g/cm³)', padL + plotW, padT + plotH - 12);

    // Dashed reference line for current displaced volume
    if (phys.displacedVolumeCm3 > 0) {
      ctx.strokeStyle = 'rgba(124, 58, 237, 0.3)';
      ctx.setLineDash([4, 3]);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      const fStart = ((rMin * phys.displacedVolumeCm3) / 1000) * ARCHIMEDES_G;
      const fEnd = ((rMax * phys.displacedVolumeCm3) / 1000) * ARCHIMEDES_G;
      ctx.moveTo(toX(rMin), toY(fStart));
      ctx.lineTo(toX(rMax), toY(fEnd));
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Recorded points
    for (const pt of points) {
      ctx.fillStyle = '#7c3aed';
      ctx.beginPath();
      ctx.arc(toX(pt.liquidDensityGcm3), toY(pt.buoyantForceN), 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    // Live operating dot
    ctx.fillStyle = '#0ea5e9';
    ctx.beginPath();
    ctx.arc(toX(liquid.densityGcm3), toY(phys.buoyantForceN), 4.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0c4a6e';
    ctx.lineWidth = 1.1;
    ctx.stroke();
  }, [liquid.densityGcm3, phys.displacedVolumeCm3, phys.buoyantForceN, points]);

  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-slate-200 bg-white p-2.5 shadow-2xs">
        <div className="mb-1 flex items-center justify-between text-[11px] font-semibold text-slate-600">
          <span>Grafiku F_A(V) — Shtytja sipas vëllimit të zhytur</span>
          <span className="font-normal text-slate-400">{points.length} pika</span>
        </div>
        <canvas
          ref={fvCanvasRef}
          className="h-[172px] w-full rounded-md"
          aria-label="Grafiku i forcës së Arkimedit sipas vëllimit të zhytur"
        />
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-2.5 shadow-2xs">
        <div className="mb-1 flex items-center justify-between text-[11px] font-semibold text-slate-600">
          <span>Grafiku F_A(ρ) — Shtytja sipas dendësisë së lëngut</span>
          <span className="font-normal text-slate-400">{points.length} pika</span>
        </div>
        <canvas
          ref={frCanvasRef}
          className="h-[172px] w-full rounded-md"
          aria-label="Grafiku i forcës së Arkimedit sipas dendësisë së lëngut"
        />
      </div>
    </div>
  );
}
