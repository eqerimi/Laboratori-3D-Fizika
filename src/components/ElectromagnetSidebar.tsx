import { useState } from 'react';
import { ArrowLeftRight, CheckCircle2, Circle } from 'lucide-react';
import { useElectromagnetStore } from '../store/useElectromagnetStore';
import {
  CORE_MATERIALS,
  computeElectromagnet,
  getCoreById,
  MAX_TRAY_CLIPS,
} from '../physics/electromagnet';
import { formatDecimalSq } from '../physics/photoelectric';
import { ElectromagnetPlots } from './ElectromagnetPlots';

export function ElectromagnetSidebar() {
  const {
    coreId,
    turns,
    currentA,
    polarity,
    showCalculations,
    biPoints,
    bnPoints,
    liftedSixWithIron,
    visitedCores,
    flippedPolarity,
    mysterySolved,
    mysteryFeedback,
    setCoreId,
    setTurns,
    stepTurns,
    setCurrentA,
    stepCurrentA,
    togglePolarity,
    setShowCalculations,
    recordBIPoint,
    recordBNPoint,
    clearMeasurements,
    checkMysteryPrediction,
  } = useElectromagnetStore();

  const [predictionInput, setPredictionInput] = useState('');

  const core = getCoreById(coreId);
  const em = computeElectromagnet(coreId, turns, currentA, polarity);

  const testedNonMagnetic = visitedCores.includes('air') && visitedCores.includes('al');

  const tasks = [
    {
      id: 1,
      text: 'Ndiz elektromagnetin: me Hekur të butë, rrit rrymën ose spirat derisa të ngrihen ≥ 8 kapëse.',
      done: liftedSixWithIron,
    },
    {
      id: 2,
      text: 'Krahaso bërthamat: provo «Ajër» dhe «Alumin» dhe vëzhgo sa kapëse ngrihen.',
      done: testedNonMagnetic,
    },
    {
      id: 3,
      text: 'Ndrysho polet: kliko butonin e polaritetit (+ / −) dhe shiko rrotullimin 180° të busullës.',
      done: flippedPolarity,
    },
    {
      id: 4,
      text: 'Mat varësinë B(I): shëno të paktën 4 pika në grafikun B(I) për rryma të ndryshme.',
      done: biPoints.length >= 4,
    },
    {
      id: 5,
      text: 'Mat varësinë B(N): shëno të paktën 3 pika në grafikun B(N) duke ndryshuar numrin e spirave.',
      done: bnPoints.length >= 3,
    },
    {
      id: 6,
      text: 'Sfida «? Bërthama X»: mat B për N = 50 dhe I = 2,0 A, dhe parashiko sa mT tregon Teslametri kur I = 4,0 A.',
      done: mysterySolved,
    },
  ];

  const completedCount = tasks.filter((t) => t.done).length;

  const handleCheckPrediction = (e: React.FormEvent) => {
    e.preventDefault();
    const val = parseFloat(predictionInput.replace(',', '.'));
    if (Number.isNaN(val) || val <= 0) return;
    checkMysteryPrediction(val);
  };

  return (
    <aside className="h-full w-full shrink-0 overflow-y-auto border-l border-slate-200/90 bg-white px-5 py-4 text-slate-800 shadow-sm lg:w-[390px] xl:w-[410px]">
      {/* Section 1: Intro */}
      <section className="mb-5">
        <div className="mb-1 flex items-center gap-2">
          <h2 className="text-[15px] font-bold text-slate-900">Çfarë bën këtu</h2>
          <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10.5px] font-semibold text-indigo-700">
            Klasa 6
          </span>
        </div>
        <p className="text-[12.5px] leading-relaxed text-slate-600">
          Kur rryma elektrike kalon nëpër telin e mbështjellë (bobinë), ajo krijon një fushë
          magnetike. Ndrysho bërthamën, numrin e spirave dhe rrymën për të parë sa kapëse çeliku
          ngrihen dhe si sillen polet në busull!
        </p>
      </section>

      {/* Section 2: Core Material */}
      <section className="mb-5">
        <h2 className="mb-2 text-[14px] font-bold text-slate-900">Materiali i bërthamës</h2>
        <div className="flex flex-wrap gap-1.5">
          {CORE_MATERIALS.map((c) => {
            const active = c.id === coreId;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => setCoreId(c.id)}
                className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-[12px] font-medium transition ${
                  active
                    ? 'border-indigo-500 bg-indigo-50 text-indigo-700 shadow-2xs'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                <span className="font-bold text-indigo-600">{c.shortLabel}</span>
                <span>{c.name}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Section 3: Coil & Current Controls */}
      <section className="mb-5 space-y-3.5">
        <h2 className="text-[14px] font-bold text-slate-900">Bobina dhe rryma</h2>

        {/* Number of turns N */}
        <div>
          <div className="mb-1 flex items-center justify-between text-[12.5px]">
            <span className="font-semibold text-slate-800">Numri i spirave N</span>
            <span className="font-mono font-semibold text-slate-700">{turns} spira</span>
          </div>
          <input
            type="range"
            min={10}
            max={100}
            step={10}
            value={turns}
            onChange={(e) => setTurns(Number(e.target.value))}
            className="lab-slider"
            aria-label="Numri i spirave N"
          />
          <div className="mt-2 flex gap-1.5">
            {[-20, -10, 10, 20].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => stepTurns(d)}
                className="rounded-full border border-indigo-200 bg-white px-2.5 py-0.5 text-[11.5px] font-medium text-indigo-700 transition hover:bg-indigo-50"
              >
                {d > 0 ? `+${d}` : d.toString().replace('-', '−')}
              </button>
            ))}
          </div>
        </div>

        {/* Electric current I */}
        <div>
          <div className="mb-1 flex items-center justify-between text-[12.5px]">
            <span className="font-semibold text-slate-800">Rryma elektrike I</span>
            <span className="font-mono font-semibold text-slate-700">
              {formatDecimalSq(currentA, 1)} A
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={5}
            step={0.1}
            value={currentA}
            onChange={(e) => setCurrentA(Number(e.target.value))}
            className="lab-slider"
            aria-label="Rryma elektrike I"
          />
          <div className="mt-2 flex flex-wrap gap-1.5">
            {[
              { label: '−0,5 A', delta: -0.5 },
              { label: '−0,1 A', delta: -0.1 },
              { label: '+0,1 A', delta: 0.1 },
              { label: '+0,5 A', delta: 0.5 },
            ].map((btn) => (
              <button
                key={btn.label}
                type="button"
                onClick={() => stepCurrentA(btn.delta)}
                className="rounded-full border border-indigo-200 bg-white px-2.5 py-0.5 text-[11.5px] font-medium text-indigo-700 transition hover:bg-indigo-50"
              >
                {btn.label}
              </button>
            ))}
          </div>
        </div>

        {/* Polarity Switch */}
        <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
          <div>
            <div className="text-[12px] font-semibold text-slate-800">Drejtimi i rrymës (Polet)</div>
            <div className="text-[11px] text-slate-500">
              {em.northPoleSide === 'none'
                ? 'Pa fushë magnetike (I = 0 A)'
                : polarity === 1
                  ? 'Poli Veri (N) poshtë · Jug (S) lart'
                  : 'Poli Jug (S) poshtë · Veri (N) lart'}
            </div>
          </div>
          <button
            type="button"
            onClick={togglePolarity}
            className="inline-flex items-center gap-1.5 rounded-full bg-indigo-600 px-3 py-1.5 text-[11.5px] font-semibold text-white shadow-2xs transition hover:bg-indigo-700"
          >
            <ArrowLeftRight className="h-3.5 w-3.5" />
            <span>{polarity === 1 ? '+ → −' : '− → +'}</span>
          </button>
        </div>

        {/* Live Digital Readout Cards */}
        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-xl bg-[#0b1929] px-3.5 py-2.5 text-sky-300 shadow-inner">
            <div className="text-[10px] font-semibold tracking-wider text-sky-400/80 uppercase">
              Teslametri (B)
            </div>
            <div className="mt-0.5 font-mono text-[18px] font-bold">
              {formatDecimalSq(em.magneticFieldMt, 2)} mT
            </div>
          </div>

          <div className="rounded-xl bg-[#0b1f17] px-3.5 py-2.5 text-emerald-300 shadow-inner">
            <div className="text-[10px] font-semibold tracking-wider text-emerald-400/80 uppercase">
              Kapëse çeliku
            </div>
            <div className="mt-0.5 font-mono text-[18px] font-bold">
              {em.clipsLifted} / {MAX_TRAY_CLIPS}
            </div>
          </div>
        </div>
      </section>

      {/* Section 4: Measurements & Plots */}
      <section className="mb-5 space-y-3 border-t border-slate-100 pt-4">
        <h2 className="text-[14px] font-bold text-slate-900">Matjet</h2>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={recordBIPoint}
            className="rounded-full border border-indigo-300 bg-white px-3 py-1 text-[12px] font-semibold text-indigo-700 transition hover:bg-indigo-50"
          >
            Shëno B(I)
          </button>
          <button
            type="button"
            onClick={recordBNPoint}
            className="rounded-full bg-indigo-600 px-3.5 py-1 text-[12px] font-semibold text-white shadow-xs transition hover:bg-indigo-700"
          >
            Shëno B(N)
          </button>
          <button
            type="button"
            onClick={clearMeasurements}
            className="rounded-full border border-slate-300 bg-white px-3 py-1 text-[12px] font-medium text-slate-600 transition hover:bg-slate-50"
          >
            Fshi matjet
          </button>
        </div>

        <ElectromagnetPlots />

        {(biPoints.length > 0 || bnPoints.length > 0) && (
          <div className="max-h-36 overflow-y-auto rounded-lg border border-slate-200 text-[11px]">
            <table className="w-full text-left">
              <thead className="sticky top-0 bg-slate-50 text-slate-500">
                <tr>
                  <th className="px-2 py-1">Grafiku</th>
                  <th className="px-2 py-1">Bërthama</th>
                  <th className="px-2 py-1">N / I</th>
                  <th className="px-2 py-1">B (mT)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono">
                {biPoints.map((pt) => (
                  <tr key={pt.id}>
                    <td className="px-2 py-1 font-sans text-sky-700">B(I)</td>
                    <td className="px-2 py-1 uppercase">{pt.coreId}</td>
                    <td className="px-2 py-1">
                      {pt.turns} sp · {formatDecimalSq(pt.currentA, 1)} A
                    </td>
                    <td className="px-2 py-1">{formatDecimalSq(pt.fieldMt, 2)}</td>
                  </tr>
                ))}
                {bnPoints.map((pt) => (
                  <tr key={pt.id} className="bg-violet-50/40">
                    <td className="px-2 py-1 font-sans font-semibold text-violet-700">B(N)</td>
                    <td className="px-2 py-1 uppercase">{pt.coreId}</td>
                    <td className="px-2 py-1">
                      {pt.turns} sp · {formatDecimalSq(pt.currentA, 1)} A
                    </td>
                    <td className="px-2 py-1">{formatDecimalSq(pt.fieldMt, 2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <label className="flex cursor-pointer items-center gap-2 pt-1 text-[12.5px] font-medium text-slate-700">
          <input
            type="checkbox"
            checked={showCalculations}
            onChange={(e) => setShowCalculations(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
          />
          <span>Shfaq llogaritjen</span>
        </label>

        {showCalculations && (
          <div className="space-y-1 rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-[11.5px] text-slate-700">
            <div>
              k_bërthamë ({core.shortLabel}) ={' '}
              <strong>
                {core.isMystery
                  ? '? (zbuloje nga matja)'
                  : `${formatDecimalSq(core.kCore, 3)} mT/(spirë·A)`}
              </strong>
            </div>
            <div>
              B = k · N · I = <strong>{formatDecimalSq(em.magneticFieldMt, 2)} mT</strong>
            </div>
            <div>
              Kapëse të ngritura = ⌊B / 0,8 mT⌋ = <strong>{em.clipsLifted}</strong>
            </div>
          </div>
        )}
      </section>

      {/* Section 5: Guided Tasks */}
      <section className="mb-5 space-y-2.5 border-t border-slate-100 pt-4">
        <div className="flex items-center justify-between">
          <h2 className="text-[14px] font-bold text-slate-900">Detyrat</h2>
          <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11.5px] font-bold text-indigo-700">
            {completedCount} / {tasks.length}
          </span>
        </div>

        <ul className="space-y-2">
          {tasks.map((task) => (
            <li
              key={task.id}
              className={`flex items-start gap-2 rounded-lg border px-2.5 py-2 text-[12px] ${
                task.done
                  ? 'border-emerald-200 bg-emerald-50/60 text-emerald-900'
                  : 'border-slate-200 bg-white text-slate-700'
              }`}
            >
              {task.done ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              ) : (
                <Circle className="mt-0.5 h-4 w-4 shrink-0 text-slate-300" />
              )}
              <span>{task.text}</span>
            </li>
          ))}
        </ul>

        <form onSubmit={handleCheckPrediction} className="mt-2 flex gap-2">
          <input
            type="text"
            inputMode="decimal"
            value={predictionInput}
            onChange={(e) => setPredictionInput(e.target.value)}
            placeholder="Parashikimi B në mT (për I = 4,0 A)"
            className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-[12.5px] outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
          />
          <button
            type="submit"
            className="shrink-0 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-[12px] font-semibold text-white transition hover:bg-indigo-700"
          >
            Kontrollo
          </button>
        </form>

        {mysteryFeedback.status !== 'idle' && (
          <p
            className={`text-[11.5px] font-medium ${
              mysteryFeedback.status === 'correct' ? 'text-emerald-700' : 'text-rose-600'
            }`}
          >
            {mysteryFeedback.message}
          </p>
        )}
      </section>

      {/* Section 6: Theory */}
      <section className="border-t border-slate-100 pt-4 pb-6">
        <h2 className="mb-1.5 text-[14px] font-bold text-slate-900">Pak teori</h2>
        <div className="space-y-2 text-[12px] leading-relaxed text-slate-600">
          <p>
            Një tel i mbështjellë ku kalon rrymë elektrike sillet si një magnet me pol{' '}
            <strong>Veri (N)</strong> dhe <strong>Jug (S)</strong>. Ky quhet{' '}
            <strong>elektromagnet</strong>.
          </p>
          <div className="rounded-lg bg-slate-100 px-3 py-2 text-center font-mono text-[12px] font-semibold text-slate-800">
            B = k_bërthamë · N · I
          </div>
          <p>
            Jo çdo metal e forcon elektromagnetin: <strong>hekuri i butë</strong> dhe{' '}
            <strong>çeliku</strong> janë ferromagnetikë dhe e rrisin shumë fushën, ndërsa{' '}
            <strong>alumini</strong> sillet pothuajse njëlloj si ajri! Ndryshimi i drejtimit të
            rrymës këmben menjëherë polet N dhe S.
          </p>
        </div>
      </section>
    </aside>
  );
}
