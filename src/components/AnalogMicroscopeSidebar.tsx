import { useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Crosshair,
  Focus,
  Layers,
  Trash2,
} from 'lucide-react';
import { useAnalogMicroscopeStore } from '../store/useAnalogMicroscopeStore';
import {
  ANALOG_EYEPIECES,
  ANALOG_OBJECTIVES,
  ANALOG_SPECIMENS,
  computeAnalogMicroscope,
} from '../physics/analogMicroscope';
import { AnalogMicroscopePlots } from './AnalogMicroscopePlots';

export function AnalogMicroscopeSidebar() {
  const {
    specimenId,
    objectiveIndex,
    eyepieceIndex,
    focusMm,
    irisPct,
    lightPct,
    stageXMm,
    stageYMm,
    showCalculations,
    explodeAmount,
    points,
    achievedSharpFocus,
    changedEyepiece,
    adjustedIris,
    visitedHighMag,
    mysterySolved,
    mysteryFeedback,
    setSpecimenId,
    setObjectiveIndex,
    setEyepieceIndex,
    setFocusMm,
    autoFocus,
    setIrisPct,
    setLightPct,
    setStageXMm,
    setStageYMm,
    centerStage,
    setShowCalculations,
    setExplodeAmount,
    recordPoint,
    clearMeasurements,
    checkMysterySize,
  } = useAnalogMicroscopeStore();

  const [sizeInput, setSizeInput] = useState('');

  const phys = computeAnalogMicroscope(
    specimenId,
    objectiveIndex,
    eyepieceIndex,
    focusMm,
    irisPct,
    lightPct
  );
  const distinctCombos = new Set(points.map((p) => p.comboLabel)).size;

  const tasks = [
    {
      id: 1,
      text: 'Gjej fokusin e mprehtë: rregullo boshtin Z (ose kliko «Auto-Fokus») derisa mprehtësia ≥ 92%.',
      done: achievedSharpFocus,
    },
    {
      id: 2,
      text: 'Ndërro okularin: provo «5×» ose «16×» dhe vëzhgo si ndryshon M_tot = M_obj × M_ok.',
      done: changedEyepiece,
    },
    {
      id: 3,
      text: 'Testo diafragmën iris: lëviz levën e kondensorit (Δ ≥ 20%) dhe shih thellësinë e fokusit në grafik.',
      done: adjustedIris,
    },
    {
      id: 4,
      text: 'Kalo te zmadhimi i lartë: aktivizo objektivin «40×» ose «100×».',
      done: visitedHighMag,
    },
    {
      id: 5,
      text: 'Regjistro të dhënat FOV(M_tot): shëno të paktën 3 kombinime të ndryshme në tabelë.',
      done: distinctCombos >= 3,
    },
    {
      id: 6,
      text: 'Sfida «? Mostra X»: mate diametrin e mikro-unazës me mikrometrin e okularit (μm).',
      done: mysterySolved,
    },
  ];

  const completedCount = tasks.filter((t) => t.done).length;

  const handleCheckMystery = (e: React.FormEvent) => {
    e.preventDefault();
    const val = parseFloat(sizeInput.replace(',', '.'));
    if (Number.isNaN(val) || val <= 0) return;
    checkMysterySize(val);
  };

  return (
    <aside className="h-full w-full shrink-0 overflow-y-auto border-l border-slate-200/90 bg-white px-5 py-4 text-slate-800 shadow-sm lg:w-[390px] xl:w-[410px]">
      {/* Intro */}
      <section className="mb-4">
        <div className="mb-1 flex items-center gap-2">
          <h2 className="text-[15px] font-bold text-slate-900">Mikroskopi Analog</h2>
          <span className="rounded-full bg-sky-50 px-2 py-0.5 text-[10.5px] font-semibold text-sky-700">
            Optikë · Binokular
          </span>
        </div>
        <p className="text-[12.5px] leading-relaxed text-slate-600">
          Vëzhgo drejtpërdrejt nëpër <strong>okularin rrethor</strong>, kombino okularin me
          objektivin (<span className="font-mono">M_tot = M_obj × M_ok</span>) dhe testo si{' '}
          <strong>diafragma iris</strong> ndryshon kontrastin e thellësinë e fokusit.
        </p>
      </section>

      {/* Specimen Selector */}
      <section className="mb-4">
        <div className="mb-1.5 text-[11.5px] font-semibold uppercase tracking-wide text-slate-500">
          Zgjidh mostrën
        </div>
        <div className="grid grid-cols-5 gap-1.5">
          {ANALOG_SPECIMENS.map((s) => {
            const active = s.id === specimenId;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setSpecimenId(s.id)}
                className={`rounded-lg border px-1 py-2 text-center text-[10.5px] font-semibold transition ${
                  active
                    ? 'border-sky-600 bg-sky-600 text-white shadow-2xs'
                    : s.isMystery
                      ? 'border-cyan-300 bg-cyan-50 text-cyan-800 hover:bg-cyan-100'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {s.shortLabel}
              </button>
            );
          })}
        </div>
        <p className="mt-1.5 text-[11.5px] text-slate-500">{phys.specimen.description}</p>
      </section>

      {/* Eyepiece Selector */}
      <section className="mb-4">
        <div className="mb-1.5 flex items-center justify-between">
          <span className="text-[11.5px] font-semibold uppercase tracking-wide text-slate-500">
            Okulari (M_ok)
          </span>
          <span className="font-mono text-[11px] font-semibold text-sky-700">
            FN = {phys.eyepiece.fieldNumberMm} mm
          </span>
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {ANALOG_EYEPIECES.map((ep) => {
            const active = ep.index === eyepieceIndex;
            return (
              <button
                key={ep.label}
                type="button"
                onClick={() => setEyepieceIndex(ep.index)}
                className={`rounded-lg border px-2 py-1.5 text-[12px] font-bold transition ${
                  active
                    ? 'border-sky-600 bg-sky-600 text-white shadow-2xs'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {ep.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Objective Selector */}
      <section className="mb-4">
        <div className="mb-1.5 flex items-center justify-between">
          <span className="text-[11.5px] font-semibold uppercase tracking-wide text-slate-500">
            Objektivi (M_obj)
          </span>
          <span className="font-mono text-[11.5px] font-semibold text-indigo-700">
            M_tot = {phys.totalMag}×
          </span>
        </div>
        <div className="grid grid-cols-4 gap-1.5">
          {ANALOG_OBJECTIVES.map((obj) => {
            const active = obj.index === objectiveIndex;
            return (
              <button
                key={obj.label}
                type="button"
                onClick={() => setObjectiveIndex(obj.index)}
                className={`flex flex-col items-center gap-1 rounded-lg border px-2 py-2 text-[12px] font-bold transition ${
                  active
                    ? 'border-indigo-500 bg-indigo-600 text-white shadow-2xs'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <span
                  className="h-1.5 w-8 rounded-full border border-slate-300/60"
                  style={{ backgroundColor: obj.bandColor }}
                />
                <span>{obj.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Focus Z + Auto-Fokus */}
      <section className="mb-4 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
        <div className="mb-2 flex items-center justify-between gap-2">
          <div>
            <div className="text-[12px] font-semibold text-slate-800">Fokusi Makro / Mikro (Z)</div>
            <div className="font-mono text-[11px] text-slate-500">
              {focusMm.toFixed(2)} mm · min sigurie {phys.objective.minSafeFocusMm.toFixed(2)} mm
            </div>
          </div>
          <button
            type="button"
            onClick={autoFocus}
            className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-emerald-700"
          >
            <Focus className="h-3.5 w-3.5" />
            <span>Auto-Fokus</span>
          </button>
        </div>
        <input
          type="range"
          min={phys.objective.minSafeFocusMm}
          max={2.4}
          step={0.01}
          value={focusMm}
          onChange={(e) => setFocusMm(parseFloat(e.target.value))}
          className="w-full accent-indigo-600"
        />
      </section>

      {/* Iris Diaphragm & Illuminator */}
      <section className="mb-4 space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
        <label className="block">
          <div className="mb-1 flex justify-between text-[12px] font-semibold text-slate-700">
            <span>Diafragma iris (kondensori)</span>
            <span className="font-mono text-sky-700">{irisPct}%</span>
          </div>
          <input
            type="range"
            min={15}
            max={100}
            step={5}
            value={irisPct}
            onChange={(e) => setIrisPct(parseInt(e.target.value, 10))}
            className="w-full accent-sky-600"
          />
        </label>

        <label className="block">
          <div className="mb-1 flex justify-between text-[12px] font-semibold text-slate-700">
            <span>Ndriçimi i bazës</span>
            <span className="font-mono text-amber-600">{lightPct}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={lightPct}
            onChange={(e) => setLightPct(parseInt(e.target.value, 10))}
            className="w-full accent-amber-500"
          />
        </label>
      </section>

      {/* X-Y Stage */}
      <section className="mb-4 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
        <div className="mb-2 flex items-center justify-between">
          <div className="text-[12px] font-semibold text-slate-800">Tavolina X-Y (mm)</div>
          <button
            type="button"
            onClick={centerStage}
            className="inline-flex items-center gap-1 rounded-full border border-slate-300 bg-white px-2.5 py-0.5 text-[11px] font-medium text-slate-700 transition hover:bg-slate-100"
          >
            <Crosshair className="h-3 w-3" />
            <span>Qendro</span>
          </button>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <div className="flex justify-between text-[11px] text-slate-600">
              <span>X</span>
              <span className="font-mono">{stageXMm.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min={-1}
              max={1}
              step={0.05}
              value={stageXMm}
              onChange={(e) => setStageXMm(parseFloat(e.target.value))}
              className="w-full accent-indigo-600"
            />
          </label>
          <label className="block">
            <div className="flex justify-between text-[11px] text-slate-600">
              <span>Y</span>
              <span className="font-mono">{stageYMm.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min={-1}
              max={1}
              step={0.05}
              value={stageYMm}
              onChange={(e) => setStageYMm(parseFloat(e.target.value))}
              className="w-full accent-indigo-600"
            />
          </label>
        </div>
      </section>

      {/* Explode Mode */}
      <section className="mb-4">
        <label className="block">
          <div className="mb-1 flex items-center justify-between text-[12px] font-semibold text-slate-700">
            <span className="inline-flex items-center gap-1.5">
              <Layers className="h-3.5 w-3.5 text-indigo-600" />
              <span>Shpërndaj pjesët (Explode)</span>
            </span>
            <span className="font-mono text-indigo-600">{Math.round(explodeAmount * 100)}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={explodeAmount}
            onChange={(e) => setExplodeAmount(parseFloat(e.target.value))}
            className="w-full accent-indigo-600"
          />
        </label>
      </section>

      {/* Digital Readout Cards */}
      <section className="mb-4 grid grid-cols-3 gap-2">
        <div className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-center">
          <div className="text-[10px] font-semibold uppercase text-slate-500">M_tot</div>
          <div className="font-mono text-[15px] font-bold text-indigo-700">{phys.totalMag}×</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-center">
          <div className="text-[10px] font-semibold uppercase text-slate-500">FOV</div>
          <div className="font-mono text-[15px] font-bold text-sky-700">{phys.fovUm} μm</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-center">
          <div className="text-[10px] font-semibold uppercase text-slate-500">Mprehtësia</div>
          <div
            className={`font-mono text-[15px] font-bold ${
              phys.sharpnessPct >= 90
                ? 'text-emerald-600'
                : phys.sharpnessPct >= 60
                  ? 'text-amber-600'
                  : 'text-rose-600'
            }`}
          >
            {phys.sharpnessPct}%
          </div>
        </div>
      </section>

      {/* Record Points & Table */}
      <section className="mb-4">
        <div className="mb-2 flex items-center gap-2">
          <button
            type="button"
            onClick={recordPoint}
            className="flex-1 rounded-lg bg-sky-600 px-3 py-2 text-[12px] font-semibold text-white transition hover:bg-sky-700"
          >
            Shëno pikën ({points.length})
          </button>
          <button
            type="button"
            onClick={clearMeasurements}
            disabled={points.length === 0}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-[12px] font-medium text-slate-600 transition hover:bg-slate-50 disabled:opacity-45"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Fshi</span>
          </button>
        </div>

        {points.length > 0 && (
          <div className="mb-3 max-h-36 overflow-y-auto rounded-lg border border-slate-200">
            <table className="w-full text-left text-[11px]">
              <thead className="sticky top-0 bg-slate-100 text-slate-600">
                <tr>
                  <th className="px-2 py-1">Ok × Obj</th>
                  <th className="px-2 py-1">M_tot</th>
                  <th className="px-2 py-1">FOV</th>
                  <th className="px-2 py-1">Iris</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono">
                {points.map((pt) => (
                  <tr key={pt.id}>
                    <td className="px-2 py-1">{pt.comboLabel}</td>
                    <td className="px-2 py-1">{pt.totalMag}×</td>
                    <td className="px-2 py-1">{pt.fovUm} μm</td>
                    <td className="px-2 py-1">{pt.irisPct}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <label className="mb-2 flex cursor-pointer items-center gap-2 text-[12px] font-medium text-slate-700">
          <input
            type="checkbox"
            checked={showCalculations}
            onChange={(e) => setShowCalculations(e.target.checked)}
            className="h-3.5 w-3.5 rounded border-slate-300 text-sky-600"
          />
          <span>Shfaq llogaritjen</span>
        </label>

        {showCalculations && (
          <div className="mb-3 rounded-lg border border-sky-100 bg-sky-50/70 p-2.5 font-mono text-[11px] leading-relaxed text-sky-950">
            <div>
              M_tot = {phys.eyepiece.mag} × {phys.objective.mag} = {phys.totalMag}×
            </div>
            <div>1 ndarje mikrometri = {phys.umPerTick} μm</div>
            <div>Thellësia e fokusit ≈ ±{phys.depthOfFieldMm.toFixed(2)} mm</div>
            <div>Kontrasti optik = {Math.round(phys.contrastFactor * 100)}%</div>
          </div>
        )}
      </section>

      {/* Live 2D Plots */}
      <section className="mb-4">
        <AnalogMicroscopePlots />
      </section>

      {/* Guided Tasks */}
      <section className="mb-4 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-[12.5px] font-bold text-slate-900">
            Detyrat {completedCount} / {tasks.length}
          </h3>
          <span className="h-1.5 w-20 overflow-hidden rounded-full bg-slate-200">
            <span
              className="block h-full bg-emerald-500 transition-all"
              style={{ width: `${(completedCount / tasks.length) * 100}%` }}
            />
          </span>
        </div>
        <ul className="space-y-1.5 text-[11.5px] leading-snug text-slate-700">
          {tasks.map((t) => (
            <li key={t.id} className="flex items-start gap-2">
              {t.done ? (
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
              ) : (
                <Circle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
              )}
              <span className={t.done ? 'text-emerald-800 line-through decoration-emerald-400/70' : ''}>
                {t.text}
              </span>
            </li>
          ))}
        </ul>

        <form onSubmit={handleCheckMystery} className="mt-3 border-t border-slate-200 pt-2.5">
          <div className="mb-1.5 text-[11.5px] font-semibold text-cyan-900">
            Diametri i mikro-unazës së «? Mostra X» (μm):
          </div>
          <div className="flex gap-1.5">
            <input
              type="text"
              inputMode="decimal"
              placeholder="p.sh. 40"
              value={sizeInput}
              onChange={(e) => setSizeInput(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-[12px] outline-none focus:border-cyan-600"
            />
            <button
              type="submit"
              className="shrink-0 rounded-lg bg-cyan-700 px-3 py-1.5 text-[12px] font-semibold text-white transition hover:bg-cyan-800"
            >
              Kontrollo
            </button>
          </div>
          {mysteryFeedback.status !== 'idle' && (
            <p
              className={`mt-1.5 text-[11px] font-medium ${
                mysteryFeedback.status === 'correct' ? 'text-emerald-700' : 'text-amber-700'
              }`}
            >
              {mysteryFeedback.message}
            </p>
          )}
        </form>
      </section>

      {/* Theory Note */}
      <section className="rounded-xl border border-slate-200 bg-white p-3 text-[11.5px] leading-relaxed text-slate-600">
        <div className="mb-1 font-bold text-slate-800">Shënim teorik</div>
        Në mikroskopin analog binokular, imazhi zmadhohet në dy shkallë: nga objektivi dhe nga
        okulari (<span className="font-mono">M_tot = M_obj × M_ok</span>). Kur mbyllet{' '}
        <strong>diafragma iris</strong> e kondensorit, rriten kontrasti dhe <em>thellësia e
        fokusit</em>, por zvogëlohet sasia e dritës që arrin te syri.
      </section>
    </aside>
  );
}
