import { useEffect, useRef } from 'react';
import { computeAdder4 } from '../physics/logicGates';
import { useLogicGatesStore } from '../store/useLogicGatesStore';

/** Retina-scaled live Timing Diagram + Ripple-Carry Delay Chart */
export function LogicGatesPlots() {
  const timingRef = useRef<HTMLCanvasElement>(null);
  const delayRef = useRef<HTMLCanvasElement>(null);

  const mode = useLogicGatesStore((s) => s.mode);
  const nodes = useLogicGatesStore((s) => s.nodes);
  const signalHistory = useLogicGatesStore((s) => s.signalHistory);
  const gateDelayMs = useLogicGatesStore((s) => s.gateDelayMs);
  const adderA = useLogicGatesStore((s) => s.adderA);
  const adderB = useLogicGatesStore((s) => s.adderB);
  const adderCin = useLogicGatesStore((s) => s.adderCin);

  // Plot 1: Digital Timing Diagram (lart = 1, poshtë = 0)
  useEffect(() => {
    const canvas = timingRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth || 350;
    const h = 152;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    const ctx = canvas.getContext('2d')!;
    ctx.scale(dpr, dpr);

    ctx.fillStyle = '#07131d';
    ctx.fillRect(0, 0, w, h);

    // Subtle vertical time grid
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
    ctx.lineWidth = 1;
    for (let x = 44; x < w; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, 22);
      ctx.lineTo(x, h - 8);
      ctx.stroke();
    }

    ctx.fillStyle = '#7dd3fc';
    ctx.font = 'bold 10.5px monospace';
    ctx.fillText('DIAGRAMI KOHOR (lart = 1, poshtë = 0)', 8, 14);

    const channels: { key: string; label: string; color: string }[] =
      mode === 'breadboard'
        ? nodes
            .filter((n) => n.kind === 'switch' || n.kind === 'lamp')
            .slice(0, 4)
            .map((n) => ({
              key: n.id,
              label: n.label,
              color: n.kind === 'switch' ? '#38bdf8' : '#facc15',
            }))
        : [
            { key: 'S0', label: 'S0', color: '#38bdf8' },
            { key: 'S1', label: 'S1', color: '#4ade80' },
            { key: 'S2', label: 'S2', color: '#a78bfa' },
            { key: 'C4', label: 'C4', color: '#fb923c' },
          ];

    if (channels.length === 0) {
      ctx.fillStyle = '#64748b';
      ctx.font = '11px sans-serif';
      ctx.fillText('Shto çelësa & llamba për të parë sinjalet', 14, 80);
      return;
    }

    const topY = 26;
    const rowH = (h - 34) / channels.length;
    const startX = 42;
    const plotW = w - startX - 10;

    channels.forEach((ch, idx) => {
      const yBase = topY + (idx + 1) * rowH - 5;
      const yHigh = yBase - Math.max(10, rowH - 12);

      // Channel label
      ctx.fillStyle = ch.color;
      ctx.font = 'bold 10px monospace';
      ctx.fillText(ch.label.slice(0, 4), 8, (yBase + yHigh) / 2 + 3);

      // Baseline
      ctx.strokeStyle = 'rgba(148,163,184,0.22)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(startX, yBase);
      ctx.lineTo(w - 10, yBase);
      ctx.stroke();

      if (signalHistory.length < 2) return;
      ctx.strokeStyle = ch.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      const stepX = plotW / Math.max(1, 63);
      for (let i = 0; i < signalHistory.length; i++) {
        const val = signalHistory[i].values[ch.key] ?? 0;
        const x = startX + i * stepX;
        const y = val === 1 ? yHigh : yBase;
        if (i === 0) {
          ctx.moveTo(x, y);
        } else {
          const prevY = (signalHistory[i - 1].values[ch.key] ?? 0) === 1 ? yHigh : yBase;
          if (prevY !== y) ctx.lineTo(x, prevY);
          ctx.lineTo(x, y);
        }
      }
      ctx.stroke();
    });
  }, [mode, nodes, signalHistory]);

  // Plot 2: Ripple-Carry Propagation Delay Bars (ms)
  useEffect(() => {
    const canvas = delayRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth || 350;
    const h = 112;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    const ctx = canvas.getContext('2d')!;
    ctx.scale(dpr, dpr);

    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#e2e8f0';
    ctx.strokeRect(0.5, 0.5, w - 1, h - 1);

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 10.5px sans-serif';
    ctx.fillText('Vonesa kumulative e mbartjes (t_p)', 10, 16);

    const adder = computeAdder4(adderA, adderB, adderCin);
    const maxMs = 8 * gateDelayMs;
    const barLeft = 42;
    const barMaxW = w - barLeft - 62;

    adder.stages.forEach((st, i) => {
      const y = 26 + i * 20;
      const ms = st.delaySteps * gateDelayMs;
      const bw = Math.max(8, (ms / Math.max(1, maxMs)) * barMaxW);

      ctx.fillStyle = '#334155';
      ctx.font = 'bold 10px monospace';
      ctx.fillText(`FA${st.index}`, 10, y + 10);

      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(barLeft, y + 2, barMaxW, 11);

      ctx.fillStyle = st.cout === 1 ? '#f59e0b' : '#6366f1';
      ctx.fillRect(barLeft, y + 2, bw, 11);

      ctx.fillStyle = '#0f172a';
      ctx.font = '10px monospace';
      ctx.fillText(`${ms} ms`, barLeft + barMaxW + 8, y + 11);
    });
  }, [adderA, adderB, adderCin, gateDelayMs]);

  return (
    <div className="space-y-2">
      <canvas ref={timingRef} className="w-full rounded-xl" style={{ height: 152 }} />
      <canvas ref={delayRef} className="w-full rounded-xl" style={{ height: 112 }} />
    </div>
  );
}
