import { useEffect, useRef } from 'react';
import { computeBatteryTelemetry, socToOcv } from '../physics/lithiumBattery';
import { useLithiumBatteryStore } from '../store/useLithiumBatteryStore';

export function LithiumBatteryPlots() {
  const timeRef = useRef<HTMLCanvasElement>(null);
  const ocvRef = useRef<HTMLCanvasElement>(null);

  const mode = useLithiumBatteryStore((s) => s.mode);
  const chargeMa = useLithiumBatteryStore((s) => s.chargeMa);
  const loadKind = useLithiumBatteryStore((s) => s.loadKind);
  const protectionEnabled = useLithiumBatteryStore((s) => s.protectionEnabled);
  const soc = useLithiumBatteryStore((s) => s.soc);
  const tempC = useLithiumBatteryStore((s) => s.tempC);
  const simHours = useLithiumBatteryStore((s) => s.simHours);
  const protectionTripped = useLithiumBatteryStore((s) => s.protectionTripped);
  const history = useLithiumBatteryStore((s) => s.history);

  const tel = computeBatteryTelemetry(mode, chargeMa, loadKind, protectionEnabled, {
    soc,
    tempC,
    simHours,
    protectionTripped,
  });

  // Plot 1: Live U(t) & I(t) Time-Series (CC -> CV transition)
  useEffect(() => {
    const canvas = timeRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth || 350;
    const h = 148;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    const ctx = canvas.getContext('2d')!;
    ctx.scale(dpr, dpr);

    ctx.fillStyle = '#07131d';
    ctx.fillRect(0, 0, w, h);

    const padL = 32;
    const padR = 12;
    const padT = 26;
    const padB = 22;
    const pw = w - padL - padR;
    const ph = h - padT - padB;

    // Gridlines for 0, 1, 2, 3, 4, 5
    ctx.strokeStyle = 'rgba(148,163,184,0.18)';
    ctx.lineWidth = 1;
    ctx.fillStyle = '#94a3b8';
    ctx.font = '9.5px monospace';
    for (let yVal = 0; yVal <= 4; yVal++) {
      const y = padT + ph - (yVal / 4.6) * ph;
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(w - padR, y);
      ctx.stroke();
      ctx.fillText(String(yVal), 10, y + 3);
    }

    ctx.fillStyle = '#c4b5fd';
    ctx.font = 'bold 10.5px monospace';
    ctx.fillText('U (V)', 8, 14);
    ctx.fillStyle = '#fdba74';
    ctx.fillText('I (A)', 54, 14);
    ctx.fillStyle = '#e2e8f0';
    ctx.textAlign = 'right';
    ctx.fillText(`${tel.terminalV.toFixed(2)} V · ${tel.absCurrentA.toFixed(2)} A`, w - 10, 14);
    ctx.textAlign = 'left';

    const maxH = Math.max(4, simHours * 1.15);
    const mapX = (hr: number) => padL + (hr / maxH) * pw;
    const mapY = (val: number) => padT + ph - (Math.min(4.6, val) / 4.6) * ph;

    if (history.length >= 2) {
      // Voltage trace (purple)
      ctx.strokeStyle = '#a78bfa';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      history.forEach((pt, idx) => {
        const x = mapX(pt.h);
        const y = mapY(pt.v);
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();

      // Current trace (orange)
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      history.forEach((pt, idx) => {
        const x = mapX(pt.h);
        const y = mapY(pt.i);
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
    }

    ctx.fillStyle = '#64748b';
    ctx.font = '9.5px monospace';
    ctx.fillText('0 h', padL, h - 6);
    ctx.textAlign = 'right';
    ctx.fillText(`${maxH.toFixed(1)} h`, w - padR, h - 6);
    ctx.textAlign = 'left';
  }, [history, simHours, tel.absCurrentA, tel.terminalV]);

  // Plot 2: 18650 OCV vs SoC curve with live dot
  useEffect(() => {
    const canvas = ocvRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth || 350;
    const h = 116;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    const ctx = canvas.getContext('2d')!;
    ctx.scale(dpr, dpr);

    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#e2e8f0';
    ctx.strokeRect(0.5, 0.5, w - 1, h - 1);

    const padL = 34;
    const padR = 14;
    const padT = 22;
    const padB = 20;
    const pw = w - padL - padR;
    const ph = h - padT - padB;

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 10.5px sans-serif';
    ctx.fillText('Kurba OCV (V) sipas mbushjes (SoC %)', 10, 14);

    // 4.2 V dashed ceiling
    const y42 = padT + ph - ((4.2 - 2.3) / 2.1) * ph;
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padL, y42);
    ctx.lineTo(w - padR, y42);
    ctx.stroke();
    ctx.setLineDash([]);

    // Curve
    ctx.strokeStyle = '#4f46e5';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i <= 50; i++) {
      const s = i / 50;
      const v = socToOcv(s);
      const x = padL + s * pw;
      const y = padT + ph - ((v - 2.3) / 2.1) * ph;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Live operating marker
    const curX = padL + soc * pw;
    const curY = padT + ph - ((socToOcv(soc) - 2.3) / 2.1) * ph;
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.arc(curX, curY, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#64748b';
    ctx.font = '9.5px monospace';
    ctx.fillText('2.4V', 4, padT + ph);
    ctx.fillText('4.2V', 4, y42 + 3);
    ctx.fillText('0%', padL, h - 5);
    ctx.textAlign = 'right';
    ctx.fillText('100%', w - padR, h - 5);
    ctx.textAlign = 'left';
  }, [soc]);

  return (
    <div className="space-y-2">
      <canvas ref={timeRef} className="w-full rounded-xl" style={{ height: 148 }} />
      <canvas ref={ocvRef} className="w-full rounded-xl" style={{ height: 116 }} />
    </div>
  );
}
