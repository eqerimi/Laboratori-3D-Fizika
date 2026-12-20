import { useState } from 'react';
import { Anchor, CheckCircle2, Circle, Waves } from 'lucide-react';
import { useArchimedesStore } from '../store/useArchimedesStore';
import {
  computeArchimedes,
  getBodyById,
  getLiquidById,
  LIQUIDS,
  TEST_BODIES,
} from '../physics/archimedes';
import { formatDecimalSq } from '../physics/photoelectric';
import { ArchimedesPlots } from './ArchimedesPlots';

export function ArchimedesSidebar() {
  const {
    bodyId,
    liquidId,
    volumeCm3,
    loweringPct,
    isReleased,
    showCalculations,
    points,
    verifiedFullSubmersionAlWater,
    submergedMetalBodiesInWater,
    sawIceFloatInWater,
    sawIceSinkInAlcohol,
    mysterySolved,
    mysteryFeedback,
    setBodyId,
    setLiquidId,
    setVolumeCm3,
    stepVolumeCm3,
    setLoweringPct,
    toggleReleased,
    setShowCalculations,
    recordPoint,
    clearMeasurements,
    checkMysteryDensity,
  } = useArchimedesStore();

  const [densityInput, setDensityInput] = useState('');

  const body = getBodyById(bodyId);
  const liquid = getLiquidById(liquidId);
  const phys = computeArchimedes(bodyId, liquidId, volumeCm3, loweringPct, isReleased);

  const distinctVolumesRecorded = new Set(points.map((p) => Math.round(p.displacedVolumeCm3))).size;
  const distinctLiquidsRecorded = new Set(points.map((p) => p.liquidId)).size;

  const tasks = [
    {
      id: 1,
      text: 'Verifiko Ligjin e Arkimedit: zhyt plotësisht (100%) «Aluminin» në «Ujë të pastër» dhe krahaso rënien e peshës me peshoren.',
      done: verifiedFullSubmersionAlWater,
    },
    {
      id: 2,
      text: 'Pavarësia nga masa e trupit: zhyt plotësisht në ujë të paktën 2 metale të ndryshme (Al, Fe ose Cu) me të njëjtin vëllim dhe vëzhgo se F_A nuk ndryshon!',
      done: submergedMetalBodiesInWater.length >= 2,
    },
    {
      id: 3,
      text: 'Kushti i pluskimit: zgjidh «Akullin», kliko «Liro trupin» në «Ujë» (pluskon) dhe pastaj provo «Alkool» (fundoset!).',
      done: sawIceFloatInWater && sawIceSinkInAlcohol,
    },
    {
      id: 4,
      text: 'Drejtëza F_A(V): shëno të paktën 4 pika me vëllime të zhytura të ndryshme.',
      done: distinctVolumesRecorded >= 4,
    },
    {
      id: 5,
      text: 'Ndikimi i dendësisë së lëngut: shëno pika në të paktën 3 lëngje të ndryshme në grafikun F_A(ρ).',
      done: distinctLiquidsRecorded >= 3,
    },
    {
      id: 6,
      text: 'Sfida «? Trupi X»: mat peshën në ajër G₀ dhe shtytjen F_A në ujë, dhe llogarit dendësinë ρ_X në g/cm³.',
      done: mysterySolved,
    },
  ];

  const completedCount = tasks.filter((t) => t.done).length;

  const handleCheckDensity = (e: React.FormEvent) => {
    e.preventDefault();
    const val = parseFloat(densityInput.replace(',', '.'));
    if (Number.isNaN(val) || val <= 0) return;
    checkMysteryDensity(val);
  };

  return (
    <aside className="h-full w-full shrink-0 overflow-y-auto border-l border-slate-200/90 bg-white px-5 py-4 text-slate-800 shadow-sm lg:w-[390px] xl:w-[410px]">
      {/* Section 1: Intro */}
      <section className="mb-4">
        <div className="mb-1 flex items-center gap-2">
          <h2 className="text-[15px] font-bold text-slate-900">Çfarë bën këtu</h2>
          <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10.5px] font-semibold text-indigo-700">
            Klasa 6 · Hidrostatikë
          </span>
        </div>
        <p className="text-[12.5px] leading-relaxed text-slate-600">
          Zhyt trupa të ndryshëm në enën e Arkimedit me derdhje. Krahaso sa Njuton «lehtësohet»
          trupi në dinamometër me peshën e lëngut që derdhet në cilindrin mbi peshoren elektronike!
        </p>
      </section>

      {/* Suspension vs Free Release Mode */}
      <section className="mb-4">
        <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
          <div>
            <div className="text-[12px] font-semibold text-slate-800">Mënyra e provës</div>
            <div className="text-[11px] text-slate-500">
              {isReleased
                ? phys.floatsNaturally
                  ? 'I lirë në enë: trupi pluskon në sipërfaqe!'
                  : 'I lirë në enë: trupi fundoset në fund!'
                : 'I varur në dinamometrin me sustë'}
            </div>
          </div>
          <button
            type="button"
            onClick={toggleReleased}
            className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-[11.5px] font-semibold shadow-2xs transition ${
              isReleased
                ? 'bg-sky-600 text-white hover:bg-sky-700'
                : 'bg-indigo-600 text-white hover:bg-indigo-700'
            }`}
          >
            {isReleased ? <Anchor className="h-3.5 w-3.5" /> : <Waves className="h-3.5 w-3.5" />}
            <span>{isReleased ? 'Vare në dinamometër' : 'Liro trupin'}</span>
          </button>
        </div>
      </section>

      {/* Section 2: Test Body Material */}
      <section className="mb-4">
        <h2 className="mb-2 text-[14px] font-bold text-slate-900">Materiali i trupit</h2>
        <div className="flex flex-wrap gap-1.5">
          {TEST_BODIES.map((b) => {
            const active = b.id === bodyId;
            return (
              <button
                key={b.id}
                type="button"
                onClick={() => setBodyId(b.id)}
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[12px] font-medium transition ${
                  active
                    ? 'border-indigo-500 bg-indigo-50 text-indigo-700 shadow-2xs'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                <span className="font-bold text-indigo-600">{b.shortLabel}</span>
                <span>{b.name}</span>
                {!b.isMystery && (
                  <span className="text-[10.5px] text-slate-400">
                    ({formatDecimalSq(b.densityGcm3, 2)})
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Section 3: Liquid Selection */}
      <section className="mb-4">
        <h2 className="mb-2 text-[14px] font-bold text-slate-900">Lëngu në enë (ρ_lëng)</h2>
        <div className="grid grid-cols-2 gap-1.5">
          {LIQUIDS.map((l) => {
            const active = l.id === liquidId;
            return (
              <button
                key={l.id}
                type="button"
                onClick={() => setLiquidId(l.id)}
                className={`flex items-center justify-between rounded-xl border px-3 py-1.5 text-[12px] font-medium transition ${
                  active
                    ? 'border-sky-500 bg-sky-50 text-sky-900 shadow-2xs'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                <span>{l.name}</span>
                <span className="font-mono text-[11px] font-semibold text-sky-700">
                  {formatDecimalSq(l.densityGcm3, 2)}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Section 4: Volume & Submersion Sliders */}
      <section className="mb-4 space-y-3.5">
        <h2 className="text-[14px] font-bold text-slate-900">Vëllimi dhe zhytja</h2>

        {/* Volume V */}
        <div>
          <div className="mb-1 flex items-center justify-between text-[12px]">
            <span className="font-semibold text-slate-800">Vëllimi i trupit V</span>
            <span className="font-mono font-semibold text-slate-700">{volumeCm3} cm³</span>
          </div>
          <input
            type="range"
            min={50}
            max={250}
            step={25}
            value={volumeCm3}
            onChange={(e) => setVolumeCm3(Number(e.target.value))}
            className="lab-slider"
            aria-label="Vëllimi i trupit V"
          />
          <div className="mt-1.5 flex gap-1.5">
            {[-50, -25, 25, 50].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => stepVolumeCm3(d)}
                className="rounded-full border border-indigo-200 bg-white px-2.5 py-0.5 text-[11px] font-medium text-indigo-700 transition hover:bg-indigo-50"
              >
                {d > 0 ? `+${d}` : d.toString().replace('-', '−')} cm³
              </button>
            ))}
          </div>
        </div>

        {/* Lowering Pct */}
        <div className={isReleased ? 'opacity-55' : ''}>
          <div className="mb-1 flex items-center justify-between text-[12px]">
            <span className="font-semibold text-slate-800">Ulja në lëng (Zhytja)</span>
            <span className="font-mono font-semibold text-slate-700">
              {Math.round(phys.submergedFraction * 100)} % ({formatDecimalSq(phys.displacedVolumeCm3, 0)} mL)
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={loweringPct}
            onChange={(e) => setLoweringPct(Number(e.target.value))}
            className="lab-slider"
            aria-label="Përqindja e zhytjes"
          />
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {[
              { label: '0% (Në ajër)', val: 0 },
              { label: '50% (Gjysma)', val: 50 },
              { label: '100% (Plotësisht)', val: 100 },
            ].map((btn) => (
              <button
                key={btn.val}
                type="button"
                onClick={() => setLoweringPct(btn.val)}
                className="rounded-full border border-indigo-200 bg-white px-2.5 py-0.5 text-[11px] font-medium text-indigo-700 transition hover:bg-indigo-50"
              >
                {btn.label}
              </button>
            ))}
          </div>
        </div>

        {/* Dual Digital Readout Cards */}
        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-xl bg-[#0f172a] px-3.5 py-2.5 text-slate-100 shadow-inner">
            <div className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
              Dinamometri (G)
            </div>
            <div className="mt-0.5 font-mono text-[18px] font-bold text-amber-300">
              {formatDecimalSq(phys.apparentWeightN, 2)} N
            </div>
            <div className="text-[10.5px] text-slate-400">
              Në ajër G₀ = {formatDecimalSq(phys.weightInAirN, 2)} N
            </div>
          </div>

          <div className="rounded-xl bg-[#0b2219] px-3.5 py-2.5 text-emerald-300 shadow-inner">
            <div className="text-[10px] font-semibold tracking-wider text-emerald-400/80 uppercase">
              Shtytja F_A = G_lëng
            </div>
            <div className="mt-0.5 font-mono text-[18px] font-bold">
              {formatDecimalSq(phys.buoyantForceN, 2)} N
            </div>
            <div className="text-[10.5px] text-emerald-400/80">
              Peshorja: {formatDecimalSq(phys.displacedLiquidMassG, 0)} g
            </div>
          </div>
        </div>
      </section>

      {/* Section 5: Measurements & Plots */}
      <section className="mb-5 space-y-3 border-t border-slate-100 pt-4">
        <h2 className="text-[14px] font-bold text-slate-900">Matjet</h2>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={recordPoint}
            className="rounded-full bg-indigo-600 px-3.5 py-1 text-[12px] font-semibold text-white shadow-xs transition hover:bg-indigo-700"
          >
            Shëno pikën F_A
          </button>
          <button
            type="button"
            onClick={clearMeasurements}
            className="rounded-full border border-slate-300 bg-white px-3 py-1 text-[12px] font-medium text-slate-600 transition hover:bg-slate-50"
          >
            Fshi matjet
          </button>
        </div>

        <ArchimedesPlots />

        {points.length > 0 && (
          <div className="max-h-36 overflow-y-auto rounded-lg border border-slate-200 text-[11px]">
            <table className="w-full text-left">
              <thead className="sticky top-0 bg-slate-50 text-slate-500">
                <tr>
                  <th className="px-2 py-1">Trupi / Lëngu</th>
                  <th className="px-2 py-1">V_zh (cm³)</th>
                  <th className="px-2 py-1">F_A (N)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono">
                {points.map((pt) => (
                  <tr key={pt.id}>
                    <td className="px-2 py-1 font-sans text-slate-700">
                      {pt.bodyId.toUpperCase()} · {pt.liquidId}
                    </td>
                    <td className="px-2 py-1">{formatDecimalSq(pt.displacedVolumeCm3, 0)}</td>
                    <td className="px-2 py-1 font-semibold text-emerald-700">
                      {formatDecimalSq(pt.buoyantForceN, 2)} N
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
              ρ_trup ({body.shortLabel}) ={' '}
              <strong>
                {body.isMystery
                  ? '? g/cm³ (zbuloje!)'
                  : `${formatDecimalSq(body.densityGcm3, 2)} g/cm³`}
              </strong>
            </div>
            <div>
              G₀ = m₀ · g = <strong>{formatDecimalSq(phys.weightInAirN, 2)} N</strong>
            </div>
            <div>
              V_zhytur = <strong>{formatDecimalSq(phys.displacedVolumeCm3, 1)} cm³ (mL)</strong>
            </div>
            <div>
              F_A = ρ_lëng · V_zhytur · g ={' '}
              <strong>{formatDecimalSq(phys.buoyantForceN, 2)} N</strong>
            </div>
            <div>
              G_dinamometër = G₀ − F_A ={' '}
              <strong>{formatDecimalSq(phys.apparentWeightN, 2)} N</strong>
            </div>
          </div>
        )}
      </section>

      {/* Section 6: Guided Tasks */}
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

        <form onSubmit={handleCheckDensity} className="mt-2 flex gap-2">
          <input
            type="text"
            inputMode="decimal"
            value={densityInput}
            onChange={(e) => setDensityInput(e.target.value)}
            placeholder="Dendësia e Trupit X (g/cm³)"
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

      {/* Section 7: Theory */}
      <section className="border-t border-slate-100 pt-4 pb-6">
        <h2 className="mb-1.5 text-[14px] font-bold text-slate-900">Pak teori</h2>
        <div className="space-y-2 text-[12px] leading-relaxed text-slate-600">
          <p>
            <strong>Ligji i Arkimedit:</strong> Çdo trup i zhytur në lëng shtyhet vertikalisht lart
            me një forcë të barabartë me <strong>peshën e lëngut të zhvendosur</strong> prej tij.
          </p>
          <div className="rounded-lg bg-slate-100 px-3 py-2 text-center font-mono text-[12px] font-semibold text-slate-800">
            F_A = ρ_lëng · V_zhytur · g = G₀ − G
          </div>
          <p>
            Kur trupi lihet i lirë: nëse <strong>ρ_trup &lt; ρ_lëng</strong> ai{' '}
            <strong>pluskon</strong>; nëse <strong>ρ_trup &gt; ρ_lëng</strong> ai{' '}
            <strong>fundoset</strong>!
          </p>
        </div>
      </section>
    </aside>
  );
}
