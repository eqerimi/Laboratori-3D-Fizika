import { useState } from 'react';
import { CheckCircle2, Circle } from 'lucide-react';
import { useLabStore } from '../store/useLabStore';
import {
  CATHODE_MATERIALS,
  computePhotoelectric,
  formatDecimalSq,
  getMaterialById,
} from '../physics/photoelectric';
import { PlotsPanel } from './PlotsPanel';

export function Sidebar() {
  const {
    materialId,
    wavelengthNm,
    intensityPct,
    anodeVoltageV,
    showCalculations,
    iuPoints,
    u0Points,
    visitedMaterials,
    testedHighIntensity,
    foundThreshold,
    velocityTaskSolved,
    velocityFeedback,
    setMaterialId,
    setWavelengthNm,
    stepWavelength,
    setIntensityPct,
    setAnodeVoltageV,
    stepAnodeVoltage,
    setShowCalculations,
    recordIUPoint,
    recordU0Point,
    clearMeasurements,
    checkVelocityAnswer,
  } = useLabStore();

  const [u0Notice, setU0Notice] = useState<string | null>(null);
  const [velocityInput, setVelocityInput] = useState('');

  const mat = getMaterialById(materialId);
  const phys = computePhotoelectric(materialId, wavelengthNm, intensityPct, anodeVoltageV);

  const tasks = [
    {
      id: 1,
      text: 'Rrit intensitetin në 95–100% me emetim aktiv dhe vëzhgo rrymën.',
      done: testedHighIntensity,
    },
    {
      id: 2,
      text: 'Gjej pragun e emetimit: rrit λ derisa elektronet të mos dalin më.',
      done: foundThreshold,
    },
    {
      id: 3,
      text: 'Regjistro të paktën 4 pika në grafikun I(U).',
      done: iuPoints.length >= 4,
    },
    {
      id: 4,
      text: 'Gjej tensionin ndalues U0 dhe shënoje me butonin «Shëno U0».',
      done: u0Points.length >= 1,
    },
    {
      id: 5,
      text: 'Shëno të paktën 3 vlera të U0 në gjatësi vale të ndryshme për të gjetur h.',
      done: u0Points.length >= 3,
    },
    {
      id: 6,
      text: 'Provo të paktën një metal tjetër të katodës dhe krahaso pragun.',
      done: visitedMaterials.length >= 2,
    },
    {
      id: 7,
      text: 'Llogarit shpejtësinë maksimale të elektroneve v (në km/s) për gjendjen aktuale.',
      done: velocityTaskSolved,
    },
  ];

  const completedCount = tasks.filter((t) => t.done).length;

  const handleRecordU0 = () => {
    const res = recordU0Point();
    if (!res.ok && res.message) {
      setU0Notice(res.message);
      setTimeout(() => setU0Notice(null), 3200);
    } else {
      setU0Notice(null);
    }
  };

  const handleVelocityCheck = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseFloat(velocityInput.replace(',', '.'));
    if (Number.isNaN(parsed) || parsed <= 0) return;
    checkVelocityAnswer(parsed);
  };

  return (
    <aside className="h-full w-full shrink-0 overflow-y-auto border-l border-slate-200/90 bg-white px-5 py-4 text-slate-800 shadow-sm lg:w-[390px] xl:w-[410px]">
      {/* Section 1: Intro */}
      <section className="mb-5">
        <h2 className="mb-1.5 text-[15px] font-bold text-slate-900">Çfarë bën këtu</h2>
        <p className="text-[12.5px] leading-relaxed text-slate-600">
          Drita bie mbi një pllakë metalike në një tub pa ajër. Nëse fotoni ka energji të
          mjaftueshme, nxjerr një elektron. Mat rrymën, gjej tensionin që i ndal elektronet dhe
          nxirr konstanten e Plankut.
        </p>
      </section>

      {/* Section 2: Cathode Metal */}
      <section className="mb-5">
        <h2 className="mb-2 text-[14px] font-bold text-slate-900">Metali i katodës</h2>
        <div className="flex flex-wrap gap-1.5">
          {CATHODE_MATERIALS.map((m) => {
            const active = m.id === materialId;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setMaterialId(m.id)}
                className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-[12px] font-medium transition ${
                  active
                    ? 'border-indigo-500 bg-indigo-50 text-indigo-700 shadow-2xs'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                <span className="font-bold text-indigo-600">{m.symbol}</span>
                <span>{m.name}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Section 3: Light & Voltage */}
      <section className="mb-5 space-y-3.5">
        <h2 className="text-[14px] font-bold text-slate-900">Drita dhe tensioni</h2>

        {/* Wavelength */}
        <div>
          <div className="mb-1 flex items-center justify-between text-[12.5px]">
            <span className="font-semibold text-slate-800">Gjatësia e valës λ</span>
            <span className="font-mono font-semibold text-slate-700">{wavelengthNm} nm</span>
          </div>
          <input
            type="range"
            min={150}
            max={750}
            step={1}
            value={wavelengthNm}
            onChange={(e) => setWavelengthNm(Number(e.target.value))}
            className="lab-slider"
            aria-label="Gjatësia e valës λ"
          />
          <div className="mt-1.5 flex items-center gap-1.5 text-[11.5px] text-slate-600">
            <span
              className="inline-block h-3 w-3 rounded-full border border-black/10"
              style={{ backgroundColor: phys.wavelengthColor }}
            />
            <span>{phys.spectrumBand}</span>
          </div>
          <div className="mt-2 flex gap-1.5">
            {[-10, -1, 1, 10].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => stepWavelength(d)}
                className="rounded-full border border-indigo-200 bg-white px-2.5 py-0.5 text-[11.5px] font-medium text-indigo-700 transition hover:bg-indigo-50"
              >
                {d > 0 ? `+${d}` : d.toString().replace('-', '−')}
              </button>
            ))}
          </div>
        </div>

        {/* Intensity */}
        <div>
          <div className="mb-1 flex items-center justify-between text-[12.5px]">
            <span className="font-semibold text-slate-800">Intensiteti (fotone në sekondë)</span>
            <span className="font-mono font-semibold text-slate-700">{intensityPct} %</span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={intensityPct}
            onChange={(e) => setIntensityPct(Number(e.target.value))}
            className="lab-slider"
            aria-label="Intensiteti"
          />
        </div>

        {/* Anode Voltage */}
        <div>
          <div className="mb-1 flex items-center justify-between text-[12.5px]">
            <span className="font-semibold text-slate-800">Tensioni i anodës U</span>
            <span className="font-mono font-semibold text-slate-700">
              {formatDecimalSq(anodeVoltageV, 2)} V
            </span>
          </div>
          <input
            type="range"
            min={-5}
            max={5}
            step={0.01}
            value={anodeVoltageV}
            onChange={(e) => setAnodeVoltageV(Number(e.target.value))}
            className="lab-slider"
            aria-label="Tensioni i anodës U"
          />
          <div className="mt-2 flex flex-wrap gap-1.5">
            {[
              { label: '−0,1 V', delta: -0.1 },
              { label: '−0,01 V', delta: -0.01 },
              { label: '+0,01 V', delta: 0.01 },
              { label: '+0,1 V', delta: 0.1 },
            ].map((btn) => (
              <button
                key={btn.label}
                type="button"
                onClick={() => stepAnodeVoltage(btn.delta)}
                className="rounded-full border border-indigo-200 bg-white px-2.5 py-0.5 text-[11.5px] font-medium text-indigo-700 transition hover:bg-indigo-50"
              >
                {btn.label}
              </button>
            ))}
          </div>
        </div>

        {/* Microammeter Digital Card */}
        <div className="flex items-center justify-between rounded-xl bg-[#0b1f17] px-4 py-3 text-emerald-300 shadow-inner">
          <span className="text-[11px] font-semibold tracking-wider text-emerald-400/80 uppercase">
            Mikroampermetri
          </span>
          <span className="font-mono text-[20px] font-bold tracking-tight text-emerald-300">
            {formatDecimalSq(phys.photocurrentNa, 2)} nA
          </span>
        </div>
      </section>

      {/* Section 4: Measurements & Graphs */}
      <section className="mb-5 space-y-3 border-t border-slate-100 pt-4">
        <h2 className="text-[14px] font-bold text-slate-900">Matjet</h2>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={recordIUPoint}
            className="rounded-full border border-indigo-300 bg-white px-3 py-1 text-[12px] font-semibold text-indigo-700 transition hover:bg-indigo-50"
          >
            Shëno pikën I(U)
          </button>
          <button
            type="button"
            onClick={handleRecordU0}
            className="rounded-full bg-indigo-600 px-3.5 py-1 text-[12px] font-semibold text-white shadow-xs transition hover:bg-indigo-700"
          >
            Shëno U0
          </button>
          <button
            type="button"
            onClick={clearMeasurements}
            className="rounded-full border border-slate-300 bg-white px-3 py-1 text-[12px] font-medium text-slate-600 transition hover:bg-slate-50"
          >
            Fshi matjet
          </button>
        </div>

        {u0Notice && (
          <p className="rounded-lg bg-amber-50 px-3 py-1.5 text-[11.5px] text-amber-800">
            {u0Notice}
          </p>
        )}

        <PlotsPanel />

        {/* Recorded Points Table */}
        {(iuPoints.length > 0 || u0Points.length > 0) && (
          <div className="max-h-36 overflow-y-auto rounded-lg border border-slate-200 text-[11px]">
            <table className="w-full text-left">
              <thead className="sticky top-0 bg-slate-50 text-slate-500">
                <tr>
                  <th className="px-2 py-1">Lloji</th>
                  <th className="px-2 py-1">λ (nm)</th>
                  <th className="px-2 py-1">U / f</th>
                  <th className="px-2 py-1">I / U0</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono">
                {iuPoints.map((pt) => (
                  <tr key={pt.id}>
                    <td className="px-2 py-1 font-sans text-indigo-700">I(U)</td>
                    <td className="px-2 py-1">{pt.wavelengthNm}</td>
                    <td className="px-2 py-1">{formatDecimalSq(pt.voltageV, 2)} V</td>
                    <td className="px-2 py-1">{formatDecimalSq(pt.currentNa, 2)} nA</td>
                  </tr>
                ))}
                {u0Points.map((pt) => (
                  <tr key={pt.id} className="bg-violet-50/40">
                    <td className="px-2 py-1 font-sans font-semibold text-violet-700">U0(f)</td>
                    <td className="px-2 py-1">{pt.wavelengthNm}</td>
                    <td className="px-2 py-1">{formatDecimalSq(pt.frequency1e14Hz, 2)}×10¹⁴</td>
                    <td className="px-2 py-1">{formatDecimalSq(pt.u0V, 2)} V</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Show calculations toggle */}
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
              f = c / λ = <strong>{formatDecimalSq(phys.frequency1e14Hz, 2)} × 10¹⁴ Hz</strong>
            </div>
            <div>
              E_foton = hc / λ = <strong>{formatDecimalSq(phys.photonEnergyEv, 2)} eV</strong>
            </div>
            <div>
              φ ({mat.symbol}) ={' '}
              <strong>
                {mat.isMystery ? '? (e panjohur)' : `${formatDecimalSq(phys.workFunctionEv, 2)} eV`}
              </strong>
            </div>
            <div>
              K_max = E − φ = <strong>{formatDecimalSq(phys.maxKineticEnergyEv, 2)} eV</strong>
            </div>
            <div>
              U0 = K_max / e = <strong>{formatDecimalSq(phys.stoppingPotentialV, 2)} V</strong>
            </div>
            <div>
              v_max = √(2·K_max / m_e) ={' '}
              <strong>{formatDecimalSq(phys.maxVelocityKmS, 1)} km/s</strong>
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

        {/* Interactive Speed Check */}
        <form onSubmit={handleVelocityCheck} className="mt-2 flex gap-2">
          <input
            type="text"
            inputMode="decimal"
            value={velocityInput}
            onChange={(e) => setVelocityInput(e.target.value)}
            placeholder="v në km/s (p.sh. 537)"
            className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-[12.5px] outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
          />
          <button
            type="submit"
            className="shrink-0 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-[12px] font-semibold text-white transition hover:bg-indigo-700"
          >
            Kontrollo
          </button>
        </form>
        {velocityFeedback.status !== 'idle' && (
          <p
            className={`text-[11.5px] font-medium ${
              velocityFeedback.status === 'correct' ? 'text-emerald-700' : 'text-rose-600'
            }`}
          >
            {velocityFeedback.message}
          </p>
        )}
      </section>

      {/* Section 6: Theory */}
      <section className="border-t border-slate-100 pt-4 pb-6">
        <h2 className="mb-1.5 text-[14px] font-bold text-slate-900">Pak teori</h2>
        <div className="space-y-2 text-[12px] leading-relaxed text-slate-600">
          <p>
            Sipas ekuacionit të Ajnshtajnit për efektin fotoelektrik, çdo foton mbart energjinë{' '}
            <span className="font-mono font-semibold text-slate-800">E = h·f = h·c / λ</span>.
          </p>
          <p>
            Elektronet dalin nga metali vetëm kur{' '}
            <span className="font-mono font-semibold text-slate-800">h·f &gt; φ</span> (ku{' '}
            <span className="font-mono">φ</span> është puna e daljes). Energjia kinetike maksimale
            është:
          </p>
          <div className="rounded-lg bg-slate-100 px-3 py-2 text-center font-mono text-[12px] font-semibold text-slate-800">
            K_max = h·f − φ = e·U0
          </div>
          <p>
            Pjerrësia e drejtëzës <span className="font-mono">U0(f)</span> jep raportin{' '}
            <span className="font-mono">h / e</span>, prej nga mund të përcaktohet konstantja e
            Plankut <span className="font-mono">h ≈ 6,63 × 10⁻³⁴ J·s</span>.
          </p>
        </div>
      </section>
    </aside>
  );
}
