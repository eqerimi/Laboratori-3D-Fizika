import { useEffect, useRef } from 'react';
import { useElectromagnetStore } from '../store/useElectromagnetStore';
import {
  computeElectromagnet,
  fitProportionalSlope,
} from '../physics/electromagnet';
import { formatDecimalSq } from '../physics/photoelectric';

export function ElectromagnetPlots() {
  const biCanvasRef = useRef<HTMLCanvasElement>(null);
  const bnCanvasRef = useRef<HTMLCanvasElement>(null);

  const coreId = useElectromagnetStore((s) => s.coreId);
  const turns = useElectromagnetStore((s) => s.turns);
  const currentA = useElectromagnetStore((s) => s.currentA);
  const polarity = useElectromagnetStore((s) => s.polarity);
  const biPoints = useElectromagnetStore((s) => s.biPoints);
  const bnPoints = useElectromagnetStore((s) => s.bnPoints);

  const em = computeElectromagnet(coreId, turns, currentA, polarity);

  const biSlope = fitProportionalSlope(
    biPoints.map((p) => ({ x: p.currentA, y: p.fieldMt }))
  );
  const bnSlope = fitProportionalSlope(
    bnPoints.map((p) => ({ x: p.turns, y: p.fieldMt }))
  );

  // 1. Draw B(I) Chart
  useEffect(() => {
    const canvas = biCanvasRef.current;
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

    const iMax = 5;
    const bMax = 40;

    const toX = (i: number) => padL + (i / iMax) * plotW;
    const toY = (b: number) => padT + plotH - (Math.min(bMax, b) / bMax) * plotH;

    // Grid
    ctx.strokeStyle = '#eef1f7';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 5; i += 1) {
      const x = toX(i);
      ctx.beginPath();
      ctx.moveTo(x, padT);
      ctx.lineTo(x, padT + plotH);
      ctx.stroke();
    }
    for (let b = 0; b <= 40; b += 10) {
      const y = toY(b);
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
    for (let b = 0; b <= 40; b += 10) {
      ctx.fillText(`${b}`, padL - 5, toY(b));
    }

    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (let i = 0; i <= 5; i += 1) {
      ctx.fillText(`${i}`, toX(i), padT + plotH + 5);
    }

    ctx.fillStyle = '#334155';
    ctx.font = '600 10px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('B (mT)', padL + 4, padT + 4);
    ctx.textAlign = 'right';
    ctx.fillText('I (A)', padL + plotW, padT + plotH - 12);

    // Live dashed curve for current core & turns
    ctx.strokeStyle = 'rgba(2, 132, 199, 0.32)';
    ctx.setLineDash([4, 3]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(toX(0), toY(0));
    const maxBAt5 = computeElectromagnet(coreId, turns, 5, polarity).magneticFieldMt;
    ctx.lineTo(toX(5), toY(maxBAt5));
    ctx.stroke();
    ctx.setLineDash([]);

    // Recorded B(I) points
    for (const pt of biPoints) {
      ctx.fillStyle = '#4f46e5';
      ctx.beginPath();
      ctx.arc(toX(pt.currentA), toY(pt.fieldMt), 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    // Current operating point
    ctx.fillStyle = '#0ea5e9';
    ctx.beginPath();
    ctx.arc(toX(currentA), toY(em.magneticFieldMt), 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0c4a6e';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }, [coreId, turns, currentA, polarity, biPoints, em.magneticFieldMt]);

  // 2. Draw B(N) Chart
  useEffect(() => {
    const canvas = bnCanvasRef.current;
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

    const nMax = 100;
    const bMax = 40;

    const toX = (n: number) => padL + (n / nMax) * plotW;
    const toY = (b: number) => padT + plotH - (Math.min(bMax, b) / bMax) * plotH;

    // Grid
    ctx.strokeStyle = '#eef1f7';
    ctx.lineWidth = 1;
    for (let n = 0; n <= 100; n += 20) {
      const x = toX(n);
      ctx.beginPath();
      ctx.moveTo(x, padT);
      ctx.lineTo(x, padT + plotH);
      ctx.stroke();
    }
    for (let b = 0; b <= 40; b += 10) {
      const y = toY(b);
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
    for (let b = 0; b <= 40; b += 10) {
      ctx.fillText(`${b}`, padL - 5, toY(b));
    }

    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (let n = 0; n <= 100; n += 20) {
      ctx.fillText(`${n}`, toX(n), padT + plotH + 5);
    }

    ctx.fillStyle = '#334155';
    ctx.font = '600 10px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('B (mT)', padL + 4, padT + 4);
    ctx.textAlign = 'right';
    ctx.fillText('N (spira)', padL + plotW, padT + plotH - 12);

    // Live dashed curve for current core & currentA
    ctx.strokeStyle = 'rgba(124, 58, 237, 0.3)';
    ctx.setLineDash([4, 3]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(toX(0), toY(0));
    const maxBAt100 = computeElectromagnet(coreId, 100, currentA, polarity).magneticFieldMt;
    ctx.lineTo(toX(100), toY(maxBAt100));
    ctx.stroke();
    ctx.setLineDash([]);

    // Recorded B(N) points
    for (const pt of bnPoints) {
      ctx.fillStyle = '#7c3aed';
      ctx.beginPath();
      ctx.arc(toX(pt.turns), toY(pt.fieldMt), 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    // Current operating point
    ctx.fillStyle = '#10b981';
    ctx.beginPath();
    ctx.arc(toX(turns), toY(em.magneticFieldMt), 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#064e3b';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }, [coreId, turns, currentA, polarity, bnPoints, em.magneticFieldMt]);

  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-slate-200 bg-white p-2.5 shadow-2xs">
        <div className="mb-1 flex items-center justify-between text-[11px] font-semibold text-slate-600">
          <span>Grafiku B(I) — Fusha sipas rrymës</span>
          <span className="font-normal text-slate-400">{biPoints.length} pika</span>
        </div>
        <canvas
          ref={biCanvasRef}
          className="h-[172px] w-full rounded-md"
          aria-label="Grafiku i fushës magnetike sipas rrymës"
        />
        {biSlope !== null && (
          <div className="mt-1.5 rounded-lg bg-sky-50 px-2.5 py-1 text-[11px] text-sky-900">
            Pjerrësia B / I ≈ <strong className="font-mono">{formatDecimalSq(biSlope, 2)} mT/A</strong>
          </div>
        )}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-2.5 shadow-2xs">
        <div className="mb-1 flex items-center justify-between text-[11px] font-semibold text-slate-600">
          <span>Grafiku B(N) — Fusha sipas spirave</span>
          <span className="font-normal text-slate-400">{bnPoints.length} pika</span>
        </div>
        <canvas
          ref={bnCanvasRef}
          className="h-[172px] w-full rounded-md"
          aria-label="Grafiku i fushës magnetike sipas spirave"
        />
        {bnSlope !== null && (
          <div className="mt-1.5 rounded-lg bg-violet-50 px-2.5 py-1 text-[11px] text-violet-900">
            Pjerrësia B / N ≈{' '}
            <strong className="font-mono">{formatDecimalSq(bnSlope, 3)} mT/spirë</strong>
          </div>
        )}
      </div>
    </div>
  );
}
