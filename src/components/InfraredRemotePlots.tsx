import { useEffect, useRef } from 'react';
import { computeInfraredRemote } from '../physics/infraredRemote';
import { useInfraredRemoteStore } from '../store/useInfraredRemoteStore';

export function InfraredRemotePlots() {
  const distCanvasRef = useRef<HTMLCanvasElement>(null);
  const angleCanvasRef = useRef<HTMLCanvasElement>(null);

  const wavelengthId = useInfraredRemoteStore((s) => s.wavelengthId);
  const barrierId = useInfraredRemoteStore((s) => s.barrierId);
  const commandId = useInfraredRemoteStore((s) => s.commandId);
  const distanceCm = useInfraredRemoteStore((s) => s.distanceCm);
  const angleDeg = useInfraredRemoteStore((s) => s.angleDeg);
  const powerPct = useInfraredRemoteStore((s) => s.powerPct);
  const measurements = useInfraredRemoteStore((s) => s.measurements);

  // Plot 1: E(r) Inverse-Square Law
  useEffect(() => {
    const canvas = distCanvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    const cssW = 356;
    const cssH = 152;
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    canvas.style.width = `${cssW}px`;
    canvas.style.height = `${cssH}px`;

    const ctx = canvas.getContext('2d')!;
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, cssW, cssH);

    const pad = { l: 42, r: 12, t: 18, b: 26 };
    const pw = cssW - pad.l - pad.r;
    const ph = cssH - pad.t - pad.b;

    const maxE = Math.max(
      1200,
      computeInfraredRemote(wavelengthId, 'none', commandId, 30, 0, powerPct)
        .measuredIrradianceMwM2 * 1.15
    );

    const xOf = (r: number) => pad.l + ((r - 15) / 105) * pw;
    const yOf = (e: number) => pad.t + ph - Math.min(1, e / maxE) * ph;

    // Background & grid
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(pad.l, pad.t, pw, ph);
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
      const y = pad.t + (ph * i) / 4;
      ctx.beginPath();
      ctx.moveTo(pad.l, y);
      ctx.lineTo(pad.l + pw, y);
      ctx.stroke();
    }
    for (const r of [30, 60, 90, 120]) {
      const x = xOf(r);
      ctx.beginPath();
      ctx.moveTo(x, pad.t);
      ctx.lineTo(x, pad.t + ph);
      ctx.stroke();
    }

    // Threshold line (45 mW/m^2)
    ctx.strokeStyle = '#f59e0b';
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(pad.l, yOf(45));
    ctx.lineTo(pad.l + pw, yOf(45));
    ctx.stroke();
    ctx.setLineDash([]);

    // Theoretical curve for current barrier & angle
    ctx.strokeStyle = '#4f46e5';
    ctx.lineWidth = 1.75;
    ctx.setLineDash([5, 3]);
    ctx.beginPath();
    for (let r = 15; r <= 120; r += 2) {
      const e = computeInfraredRemote(
        wavelengthId,
        barrierId,
        commandId,
        r,
        angleDeg,
        powerPct
      ).measuredIrradianceMwM2;
      const x = xOf(r);
      const y = yOf(e);
      if (r === 15) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.setLineDash([]);

    // Recorded points
    ctx.fillStyle = '#0ea5e9';
    for (const m of measurements) {
      ctx.beginPath();
      ctx.arc(xOf(m.distanceCm), yOf(m.irradianceMwM2), 3.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Live operating dot
    const cur = computeInfraredRemote(
      wavelengthId,
      barrierId,
      commandId,
      distanceCm,
      angleDeg,
      powerPct
    );
    ctx.fillStyle = cur.tvDecoded ? '#10b981' : '#ef4444';
    ctx.beginPath();
    ctx.arc(xOf(distanceCm), yOf(cur.measuredIrradianceMwM2), 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Axes & labels
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1;
    ctx.strokeRect(pad.l, pad.t, pw, ph);

    ctx.fillStyle = '#334155';
    ctx.font = 'bold 10.5px sans-serif';
    ctx.fillText('E(r) · Ligji i katrorit të kundërt (1/r²)', pad.l, 12);

    ctx.font = '9.5px sans-serif';
    ctx.fillStyle = '#64748b';
    ctx.textAlign = 'center';
    for (const r of [15, 45, 75, 105]) {
      ctx.fillText(`${r} cm`, xOf(r), cssH - 8);
    }
    ctx.textAlign = 'right';
    ctx.fillText(`${Math.round(maxE)}`, pad.l - 5, pad.t + 8);
    ctx.fillText(`${Math.round(maxE / 2)}`, pad.l - 5, pad.t + ph / 2 + 3);
    ctx.fillText('0', pad.l - 5, pad.t + ph + 3);
  }, [wavelengthId, barrierId, commandId, distanceCm, angleDeg, powerPct, measurements]);

  // Plot 2: E(theta) Angular Sensitivity
  useEffect(() => {
    const canvas = angleCanvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    const cssW = 356;
    const cssH = 148;
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    canvas.style.width = `${cssW}px`;
    canvas.style.height = `${cssH}px`;

    const ctx = canvas.getContext('2d')!;
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, cssW, cssH);

    const pad = { l: 42, r: 12, t: 18, b: 26 };
    const pw = cssW - pad.l - pad.r;
    const ph = cssH - pad.t - pad.b;

    const peakE = Math.max(
      120,
      computeInfraredRemote(wavelengthId, barrierId, commandId, distanceCm, 0, powerPct)
        .measuredIrradianceMwM2 * 1.15
    );

    const xOf = (a: number) => pad.l + ((a + 60) / 120) * pw;
    const yOf = (e: number) => pad.t + ph - Math.min(1, e / peakE) * ph;

    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(pad.l, pad.t, pw, ph);
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
      const y = pad.t + (ph * i) / 4;
      ctx.beginPath();
      ctx.moveTo(pad.l, y);
      ctx.lineTo(pad.l + pw, y);
      ctx.stroke();
    }
    for (const a of [-30, 0, 30]) {
      const x = xOf(a);
      ctx.beginPath();
      ctx.moveTo(x, pad.t);
      ctx.lineTo(x, pad.t + ph);
      ctx.stroke();
    }

    // Angular curve
    ctx.strokeStyle = '#0f766e';
    ctx.lineWidth = 1.75;
    ctx.setLineDash([5, 3]);
    ctx.beginPath();
    for (let a = -60; a <= 60; a += 2) {
      const e = computeInfraredRemote(
        wavelengthId,
        barrierId,
        commandId,
        distanceCm,
        a,
        powerPct
      ).measuredIrradianceMwM2;
      const x = xOf(a);
      const y = yOf(e);
      if (a === -60) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.setLineDash([]);

    // Recorded points
    ctx.fillStyle = '#0ea5e9';
    for (const m of measurements) {
      ctx.beginPath();
      ctx.arc(xOf(m.angleDeg), yOf(m.irradianceMwM2), 3.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Live operating dot
    const cur = computeInfraredRemote(
      wavelengthId,
      barrierId,
      commandId,
      distanceCm,
      angleDeg,
      powerPct
    );
    ctx.fillStyle = cur.tvDecoded ? '#10b981' : '#ef4444';
    ctx.beginPath();
    ctx.arc(xOf(angleDeg), yOf(cur.measuredIrradianceMwM2), 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1;
    ctx.strokeRect(pad.l, pad.t, pw, ph);

    ctx.fillStyle = '#334155';
    ctx.font = 'bold 10.5px sans-serif';
    ctx.fillText('E(θ) · Ndjeshmëria këndore e diodës IR', pad.l, 12);

    ctx.font = '9.5px sans-serif';
    ctx.fillStyle = '#64748b';
    ctx.textAlign = 'center';
    for (const a of [-60, -30, 0, 30, 60]) {
      ctx.fillText(`${a}°`, xOf(a), cssH - 8);
    }
    ctx.textAlign = 'right';
    ctx.fillText(`${Math.round(peakE)}`, pad.l - 5, pad.t + 8);
    ctx.fillText('0', pad.l - 5, pad.t + ph + 3);
  }, [wavelengthId, barrierId, commandId, distanceCm, angleDeg, powerPct, measurements]);

  return (
    <div className="space-y-2.5">
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white p-1.5 shadow-2xs">
        <canvas ref={distCanvasRef} className="block w-full" />
      </div>
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white p-1.5 shadow-2xs">
        <canvas ref={angleCanvasRef} className="block w-full" />
      </div>
    </div>
  );
}
