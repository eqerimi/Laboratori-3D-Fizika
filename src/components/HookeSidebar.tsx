import { useState } from 'react';
import { Activity, CheckCircle2, Circle, PauseCircle } from 'lucide-react';
import { useHookeStore } from '../store/useHookeStore';
import { computeHooke, getSpringById, SPRINGS } from '../physics/hooke';
import { formatDecimalSq } from '../physics/photoelectric';
import { HookePlots } from './HookePlots';

export function HookeSidebar() {
  const {
    springId,
    massG,
    showCalculations,
    points,
    measuredZeroLoad,
    tested100gMedium,
    tested200gMedium,
    triggeredOscillation,
    testedParallelSprings,
    mysterySolved,
    mysteryFeedback,
    setSpringId,
    setMassG,
    stepMassG,
    pluckSpring,
    settleSpring,
    setShowCalculations,
    recordPoint,
    clearMeasurements,
    checkMysteryStiffness,
  } = useHookeStore();

  const [stiffnessInput, setStiffnessInput] = useState('');

  const spring = getSpringById(springId);
  const phys = computeHooke(springId, massG);

  const distinctMassPoints = new Set(points.map((p) => p.massG)).size;

  const tasks = [
    {
      id: 1,
      text: 'Mat gjatësinë pa ngarkesë (L₀): kliko «0 g (Pa peshë)» dhe lexo L₀ = 12,0 cm te kursori i kuq.',
      done: measuredZeroLoad,
    },
    {
      id: 2,
      text: 'Përpjesëtimi i drejtë: me «Çelik mesatare», krahaso Δx për m = 100 g dhe m = 200 g.',
      done: tested100gMedium && tested200gMedium,
    },
    {
      id: 3,
      text: 'Eksploro lëkundjen elastike: kliko «Tërhiq & Lësho» dhe vëzhgo ndryshimin e shigjetës F_el.',
      done: triggeredOscillation,
    },
    {
      id: 4,
      text: 'Drejtëza e Hukut F(Δx): shëno të paktën 4 pika me masa të ndryshme për të gjetur k.',
      done: distinctMassPoints >= 4,
    },
    {
      id: 5,
      text: '2 Susta paralele: zgjidh «2 Susta paralele» me peshë dhe vëzhgo përgjysmimin e zgjatjes Δx!',
      done: testedParallelSprings,
    },
    {
      id: 6,
      text: 'Sfida «? Susta X»: mat zgjatjen Δx = L − 12 cm dhe llogarit koeficientin k_X në N/cm.',
      done: mysterySolved,
    },
  ];

  const completedCount = tasks.filter((t) => t.done).length;

  const handleCheckMystery = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseFloat(stiffnessInput.replace(',', '.'));
    if (Number.isNaN(parsed) || parsed <= 0) return;
    checkMysteryStiffness(parsed);
  };

  return (
    <aside className="h-full w-full shrink-0 overflow-y-auto border-l border-slate-200/90 bg-white px-5 py-4 text-slate-800 shadow-sm lg:w-[390px] xl:w-[410px]">
      {/* Section 1: Intro */}
      <section className="mb-4">
        <div className="mb-1 flex items-center gap-2">
          <h2 className="text-[15px] font-bold text-slate-900">Çfarë bën këtu</h2>
          <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10.5px] font-semibold text-indigo-700">
            Klasa 6 · Mekanikë
          </span>
        </div>
        <p className="text-[12.5px] leading-relaxed text-slate-600">
          Var pesha në sustën elastike, lexo gjatësinë në shkallën pasqyrore dhe zbulo{' '}
          <strong>Ligjin e Hukut</strong>: zgjatja <span className="font-mono">Δx = L − L₀</span>{' '}
          është në përpjesëtim të drejtë me forcën <span className="font-mono">F = k · Δx</span>!
        </p>
      </section>

      {/* Oscillation / Settle Physical Controls */}
      <section className="mb-4">
        <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
          <div>
            <div className="text-[12px] font-semibold text-slate-800">Dinamika e sustës</div>
            <div className="text-[11px] text-slate-500">Provo lëkundjen harmonike ose qetësoje</div>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={pluckSpring}
              className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-indigo-600 px-2.5 py-1.5 text-[11.5px] font-semibold text-white shadow-2xs transition hover:bg-indigo-700"
            >
              <Activity className="h-3.5 w-3.5" />
              <span>Tërhiq &amp; Lësho</span>
            </button>
            <button
              type="button"
              onClick={settleSpring}
              className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-slate-300 bg-white px-2.5 py-1.5 text-[11.5px] font-medium text-slate-700 transition hover:bg-slate-100"
            >
              <PauseCircle className="h-3.5 w-3.5" />
              <span>Qetëso</span>
            </button>
          </div>
        </div>
      </section>

      {/* Section 2: Spring Selector */}
      <section className="mb-4">
        <h2 className="mb-2 text-[14px] font-bold text-slate-900">Zgjedhja e sustës</h2>
        <div className="flex flex-wrap gap-1.5">
          {SPRINGS.map((sp) => {
            const active = sp.id === springId;
            return (
              <button
                key={sp.id}
                type="button"
                onClick={() => setSpringId(sp.id)}
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[12px] font-medium transition ${
                  active
                    ? 'border-indigo-500 bg-indigo-50 text-indigo-700 shadow-2xs'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                <span className="font-bold text-indigo-600">{sp.shortLabel}</span>
                <span>{sp.name}</span>
                {!sp.isMystery && (
                  <span className="text-[10.5px] text-slate-400">
                    ({formatDecimalSq(sp.kNcm, 2)})
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Section 3: Suspended Mass Slider */}
      <section className="mb-4 space-y-3.5">
        <h2 className="text-[14px] font-bold text-slate-900">Masa e varur dhe zgjatja</h2>

        <div>
          <div className="mb-1 flex items-center justify-between gap-2 text-[12px]">
            <span className="font-semibold text-slate-800">Masa m (Pesha F)</span>
            <span className="whitespace-nowrap font-mono font-semibold text-indigo-700">
              {massG} g · {formatDecimalSq(phys.forceN, 2)} N
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={500}
            step={25}
            value={massG}
            onChange={(e) => setMassG(Number(e.target.value))}
            className="lab-slider"
            aria-label="Masa e varur m"
          />
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setMassG(0)}
              className="rounded-full border border-rose-200 bg-rose-50/70 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700 transition hover:bg-rose-100"
            >
              0 g (Pa peshë)
            </button>
            {[-100, -50, 50, 100].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => stepMassG(d)}
                className="rounded-full border border-indigo-200 bg-white px-2.5 py-0.5 text-[11px] font-medium text-indigo-700 transition hover:bg-indigo-50"
              >
                {d > 0 ? `+${d} g` : `${d.toString().replace('-', '−')} g`}
              </button>
            ))}
          </div>
        </div>

        {/* Dual Digital Readout Cards */}
        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-xl bg-[#0f172a] px-3.5 py-2.5 text-slate-100 shadow-inner">
            <div className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
              Gjatësia L në shkallë
            </div>
            <div className="mt-0.5 font-mono text-[18px] font-bold text-sky-300">
              {formatDecimalSq(phys.totalLengthCm, 1)} cm
            </div>
            <div className="text-[10.5px] text-slate-400">
              Pa peshë L₀ = {formatDecimalSq(phys.naturalLengthCm, 1)} cm
            </div>
          </div>

          <div className="rounded-xl bg-[#0b2219] px-3.5 py-2.5 text-emerald-300 shadow-inner">
            <div className="text-[10px] font-semibold tracking-wider text-emerald-400/80 uppercase">
              Zgjatja Δx = L − L₀
            </div>
            <div className="mt-0.5 font-mono text-[18px] font-bold">
              {formatDecimalSq(phys.extensionCm, 2)} cm
            </div>
            <div className="text-[10.5px] text-emerald-400/80">
              Forca F = {formatDecimalSq(phys.forceN, 2)} N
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
            onClick={recordPoint}
            className="rounded-full bg-indigo-600 px-3.5 py-1 text-[12px] font-semibold text-white shadow-xs transition hover:bg-indigo-700"
          >
            Shëno pikën (Δx, F)
          </button>
          <button
            type="button"
            onClick={clearMeasurements}
            className="rounded-full border border-slate-300 bg-white px-3 py-1 text-[12px] font-medium text-slate-600 transition hover:bg-slate-50"
          >
            Fshi matjet
          </button>
        </div>

        <HookePlots />

        {points.length > 0 && (
          <div className="max-h-36 overflow-y-auto rounded-lg border border-slate-200 text-[11px]">
            <table className="w-full text-left">
              <thead className="sticky top-0 bg-slate-50 text-slate-500">
                <tr>
                  <th className="px-2 py-1">Susta</th>
                  <th className="px-2 py-1">F (N)</th>
                  <th className="px-2 py-1">L (cm)</th>
                  <th className="px-2 py-1">Δx (cm)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono">
                {points.map((pt) => (
                  <tr key={pt.id}>
                    <td className="px-2 py-1 font-sans uppercase text-slate-700">{pt.springId}</td>
                    <td className="px-2 py-1">{formatDecimalSq(pt.forceN, 2)}</td>
                    <td className="px-2 py-1">{formatDecimalSq(pt.totalLengthCm, 1)}</td>
                    <td className="px-2 py-1 font-semibold text-emerald-700">
                      {formatDecimalSq(pt.extensionCm, 2)}
                    </td>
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
              F = m · g = <strong>{formatDecimalSq(phys.forceN, 2)} N</strong>
            </div>
            <div>
              Δx = L − L₀ = {formatDecimalSq(phys.totalLengthCm, 1)} − 12,0 ={' '}
              <strong>{formatDecimalSq(phys.extensionCm, 2)} cm</strong>
            </div>
            <div>
              k ({spring.shortLabel}) = F / Δx ={' '}
              <strong>
                {spring.isMystery
                  ? '? N/cm (llogarite vetë!)'
                  : `${formatDecimalSq(phys.stiffnessNcm, 2)} N/cm`}
              </strong>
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

        <form onSubmit={handleCheckMystery} className="mt-2 flex gap-2">
          <input
            type="text"
            inputMode="decimal"
            value={stiffnessInput}
            onChange={(e) => setStiffnessInput(e.target.value)}
            placeholder="Koeficienti k_X në N/cm"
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
            <strong>Ligji i Hukut:</strong> Forca elastike që lind në sustë është në përpjesëtim të
            drejtë me <strong>zgjatjen Δx</strong> të saj (dhe jo me gjatësinë e plotë{' '}
            <span className="font-mono">L</span>):
          </p>
          <div className="rounded-lg bg-slate-100 px-3 py-2 text-center font-mono text-[12px] font-semibold text-slate-800">
            F_el = k · Δx, &nbsp;&nbsp;ku Δx = L − L₀
          </div>
          <p>
            Koeficienti <span className="font-mono">k</span> tregon sa Njuton forcë duhen për ta
            zgjatur sustën me <span className="font-mono">1 cm</span>. Dy susta të njëjta në paralel
            e ndajnë peshën përgjysmë, prandaj zgjaten dy herë më pak!
          </p>
        </div>
      </section>
    </aside>
  );
}
