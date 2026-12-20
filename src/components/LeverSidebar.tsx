import { useState } from 'react';
import { CheckCircle2, Circle, Lock, Unlock, HelpCircle } from 'lucide-react';
import { useLeverStore } from '../store/useLeverStore';
import { computeLever } from '../physics/lever';
import { formatDecimalSq } from '../physics/photoelectric';
import { LeverPlots } from './LeverPlots';

export function LeverSidebar() {
  const {
    leftMassG,
    useMysteryMass,
    leftArmCm,
    rightMassG,
    rightArmCm,
    isLocked,
    showCalculations,
    points,
    solvedSymmetricBalance,
    solvedHeavyLift,
    usedLockAndBalanced,
    achievedHighMA,
    mysterySolved,
    mysteryFeedback,
    setLeftMassG,
    stepLeftMassG,
    setUseMysteryMass,
    setLeftArmCm,
    stepLeftArmCm,
    setRightMassG,
    stepRightMassG,
    setRightArmCm,
    stepRightArmCm,
    toggleLock,
    setShowCalculations,
    recordEquilibriumPoint,
    clearMeasurements,
    checkMysteryMass,
  } = useLeverStore();

  const [notice, setNotice] = useState<string | null>(null);
  const [mysteryInput, setMysteryInput] = useState('');

  const phys = computeLever(
    leftMassG,
    useMysteryMass,
    leftArmCm,
    rightMassG,
    rightArmCm,
    isLocked
  );

  const tasks = [
    {
      id: 1,
      text: 'Ekuilibri simetrik: vendos m₁ = 200 g në d₁ = 25 cm dhe balancoje me m₂ = 200 g.',
      done: solvedSymmetricBalance,
    },
    {
      id: 2,
      text: 'Ngri peshë të rëndë me pak forcë: balanco m₁ = 400 g në d₁ = 10 cm duke përdorur m₂ = 100 g!',
      done: solvedHeavyLift,
    },
    {
      id: 3,
      text: 'Kurba F₂(d₂): shëno të paktën 4 pika ekuilibri me kombinime të ndryshme.',
      done: points.length >= 4,
    },
    {
      id: 4,
      text: 'Parashiko para lirimit: aktivizo «Blloko shufrën», ndrysho peshat/krahët dhe liroje drejt në ekuilibër!',
      done: usedLockAndBalanced,
    },
    {
      id: 5,
      text: 'Përfitimi mekanik K ≥ 4: krijo ekuilibër ku F₁ është të paktën 4 herë më e madhe se F₂.',
      done: achievedHighMA,
    },
    {
      id: 6,
      text: 'Sfida «? Pakoja X»: vare Pakon X në krahun e majtë, balanco lozin dhe gjej masën e saj në gram (g).',
      done: mysterySolved,
    },
  ];

  const completedCount = tasks.filter((t) => t.done).length;

  const handleRecord = () => {
    const res = recordEquilibriumPoint();
    if (!res.ok && res.message) {
      setNotice(res.message);
      setTimeout(() => setNotice(null), 3500);
    } else {
      setNotice(null);
    }
  };

  const handleCheckMystery = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseFloat(mysteryInput.replace(',', '.'));
    if (Number.isNaN(parsed) || parsed <= 0) return;
    checkMysteryMass(parsed);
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
          Vendos pesha në të dy krahët e shufrës së shkallëzuar dhe zbulo kur lozi qëndron në
          ekuilibër horizontal: <span className="font-mono font-semibold">F₁ · d₁ = F₂ · d₂</span>.
        </p>
      </section>

      {/* Mechanical Beam Lock */}
      <section className="mb-4">
        <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
          <div>
            <div className="text-[12px] font-semibold text-slate-800">Kyçi mekanik i shufrës</div>
            <div className="text-[11px] text-slate-500">
              {isLocked
                ? 'Shufra mbahet drejt (vendos peshat e pastaj liroje)'
                : 'Shufra lëviz lirisht sipas momenteve'}
            </div>
          </div>
          <button
            type="button"
            onClick={toggleLock}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11.5px] font-semibold shadow-2xs transition ${
              isLocked
                ? 'bg-sky-600 text-white hover:bg-sky-700'
                : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
            }`}
          >
            {isLocked ? <Unlock className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
            <span>{isLocked ? 'Liro shufrën' : 'Blloko shufrën'}</span>
          </button>
        </div>
      </section>

      {/* Section 2: Left Arm Controls (Load F1, d1) */}
      <section className="mb-4 space-y-3 rounded-xl border border-rose-100 bg-rose-50/35 p-3.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[13.5px] font-bold text-rose-950">Krahu i majtë (Ngarkesa)</h2>
          <button
            type="button"
            onClick={() => setUseMysteryMass(!useMysteryMass)}
            className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11.5px] font-semibold transition ${
              useMysteryMass
                ? 'border-violet-600 bg-violet-600 text-white shadow-2xs'
                : 'border-violet-300 bg-white text-violet-700 hover:bg-violet-50'
            }`}
          >
            <HelpCircle className="h-3.5 w-3.5" />
            <span>? Pakoja X</span>
          </button>
        </div>

        {/* Left Mass m1 */}
        {!useMysteryMass ? (
          <div>
            <div className="mb-1 flex items-center justify-between gap-2 text-[12px]">
              <span className="font-semibold text-slate-800">Masa m₁ (F₁)</span>
              <span className="whitespace-nowrap font-mono font-semibold text-rose-700">
                {leftMassG} g · {formatDecimalSq(phys.leftForceN, 2)} N
              </span>
            </div>
            <input
              type="range"
              min={50}
              max={500}
              step={25}
              value={leftMassG}
              onChange={(e) => setLeftMassG(Number(e.target.value))}
              className="lab-slider"
              aria-label="Masa e majtë m1"
            />
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {[-50, -25, 25, 50].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => stepLeftMassG(d)}
                  className="rounded-full border border-rose-200 bg-white px-2.5 py-0.5 text-[11px] font-medium text-rose-700 transition hover:bg-rose-50"
                >
                  {d > 0 ? `+${d} g` : `${d.toString().replace('-', '−')} g`}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="rounded-lg border border-violet-200 bg-violet-50/80 px-3 py-2 text-[12px] text-violet-900">
            Në krahun e majtë është varur <strong>«? Pakoja X»</strong> me masë të panjohur. Balanco
            lozin për ta zbuluar!
          </div>
        )}

        {/* Left Arm d1 */}
        <div>
          <div className="mb-1 flex items-center justify-between text-[12px]">
            <span className="font-semibold text-slate-800">Krahu i forcës d₁</span>
            <span className="font-mono font-semibold text-slate-700">{leftArmCm} cm</span>
          </div>
          <input
            type="range"
            min={5}
            max={50}
            step={5}
            value={leftArmCm}
            onChange={(e) => setLeftArmCm(Number(e.target.value))}
            className="lab-slider"
            aria-label="Krahu i majtë d1"
          />
          <div className="mt-1.5 flex gap-1.5">
            {[-10, -5, 5, 10].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => stepLeftArmCm(d)}
                className="rounded-full border border-rose-200 bg-white px-2.5 py-0.5 text-[11px] font-medium text-rose-700 transition hover:bg-rose-50"
              >
                {d > 0 ? `+${d} cm` : `${d.toString().replace('-', '−')} cm`}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Section 3: Right Arm Controls (Effort F2, d2) */}
      <section className="mb-4 space-y-3 rounded-xl border border-sky-100 bg-sky-50/35 p-3.5">
        <h2 className="text-[13.5px] font-bold text-sky-950">Krahu i djathtë (Forca balancuese)</h2>

        {/* Right Mass m2 */}
        <div>
          <div className="mb-1 flex items-center justify-between gap-2 text-[12px]">
            <span className="font-semibold text-slate-800">Masa m₂ (F₂)</span>
            <span className="whitespace-nowrap font-mono font-semibold text-sky-700">
              {rightMassG} g · {formatDecimalSq(phys.rightForceN, 2)} N
            </span>
          </div>
          <input
            type="range"
            min={25}
            max={500}
            step={25}
            value={rightMassG}
            onChange={(e) => setRightMassG(Number(e.target.value))}
            className="lab-slider"
            aria-label="Masa e djathtë m2"
          />
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {[-50, -25, 25, 50].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => stepRightMassG(d)}
                className="rounded-full border border-sky-200 bg-white px-2.5 py-0.5 text-[11px] font-medium text-sky-700 transition hover:bg-sky-50"
              >
                {d > 0 ? `+${d} g` : `${d.toString().replace('-', '−')} g`}
              </button>
            ))}
          </div>
        </div>

        {/* Right Arm d2 */}
        <div>
          <div className="mb-1 flex items-center justify-between text-[12px]">
            <span className="font-semibold text-slate-800">Krahu i forcës d₂</span>
            <span className="font-mono font-semibold text-slate-700">{rightArmCm} cm</span>
          </div>
          <input
            type="range"
            min={5}
            max={50}
            step={5}
            value={rightArmCm}
            onChange={(e) => setRightArmCm(Number(e.target.value))}
            className="lab-slider"
            aria-label="Krahu i djathtë d2"
          />
          <div className="mt-1.5 flex gap-1.5">
            {[-10, -5, 5, 10].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => stepRightArmCm(d)}
                className="rounded-full border border-sky-200 bg-white px-2.5 py-0.5 text-[11px] font-medium text-sky-700 transition hover:bg-sky-50"
              >
                {d > 0 ? `+${d} cm` : `${d.toString().replace('-', '−')} cm`}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Live Moment Digital Cards */}
      <section className="mb-5 space-y-2">
        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-xl bg-[#1e152a] px-3.5 py-2.5 text-rose-300 shadow-inner">
            <div className="text-[10px] font-semibold tracking-wider text-rose-400/80 uppercase">
              Momenti M₁ (Majtas)
            </div>
            <div className="mt-0.5 font-mono text-[17px] font-bold">
              {useMysteryMass ? '? N·cm' : `${formatDecimalSq(phys.leftMomentNcm, 1)} N·cm`}
            </div>
          </div>

          <div className="rounded-xl bg-[#0b1929] px-3.5 py-2.5 text-sky-300 shadow-inner">
            <div className="text-[10px] font-semibold tracking-wider text-sky-400/80 uppercase">
              Momenti M₂ (Djathtas)
            </div>
            <div className="mt-0.5 font-mono text-[17px] font-bold">
              {formatDecimalSq(phys.rightMomentNcm, 1)} N·cm
            </div>
          </div>
        </div>

        {!useMysteryMass && phys.isBalanced && (
          <div className="flex items-center justify-between rounded-lg bg-emerald-50 px-3 py-1.5 text-[11.5px] font-medium text-emerald-900">
            <span>Përfitimi mekanik i lozit (K = F₁ / F₂):</span>
            <span className="font-mono font-bold">
              {formatDecimalSq(phys.mechanicalAdvantage, 2)}×
            </span>
          </div>
        )}
      </section>

      {/* Section 4: Measurements & Plots */}
      <section className="mb-5 space-y-3 border-t border-slate-100 pt-4">
        <h2 className="text-[14px] font-bold text-slate-900">Matjet</h2>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleRecord}
            className="rounded-full bg-indigo-600 px-3.5 py-1 text-[12px] font-semibold text-white shadow-xs transition hover:bg-indigo-700"
          >
            Shëno pikën e ekuilibrit
          </button>
          <button
            type="button"
            onClick={clearMeasurements}
            className="rounded-full border border-slate-300 bg-white px-3 py-1 text-[12px] font-medium text-slate-600 transition hover:bg-slate-50"
          >
            Fshi matjet
          </button>
        </div>

        {notice && (
          <p className="rounded-lg bg-amber-50 px-3 py-1.5 text-[11.5px] text-amber-800">
            {notice}
          </p>
        )}

        <LeverPlots />

        {points.length > 0 && (
          <div className="max-h-36 overflow-y-auto rounded-lg border border-slate-200 text-[11px]">
            <table className="w-full text-left">
              <thead className="sticky top-0 bg-slate-50 text-slate-500">
                <tr>
                  <th className="px-2 py-1">F₁ · d₁</th>
                  <th className="px-2 py-1">F₂ · d₂</th>
                  <th className="px-2 py-1">M (N·cm)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono">
                {points.map((pt) => (
                  <tr key={pt.id}>
                    <td className="px-2 py-1 text-rose-700">
                      {formatDecimalSq(pt.leftForceN, 2)}N · {pt.leftArmCm}cm
                    </td>
                    <td className="px-2 py-1 text-sky-700">
                      {formatDecimalSq(pt.rightForceN, 2)}N · {pt.rightArmCm}cm
                    </td>
                    <td className="px-2 py-1 font-semibold text-emerald-700">
                      {formatDecimalSq(pt.rightMomentNcm, 1)}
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
              F₁ = m₁ · g ={' '}
              <strong>
                {useMysteryMass ? '? N' : `${formatDecimalSq(phys.leftForceN, 2)} N`}
              </strong>
            </div>
            <div>
              F₂ = m₂ · g = <strong>{formatDecimalSq(phys.rightForceN, 2)} N</strong>
            </div>
            <div>
              M₁ = F₁ · d₁ ={' '}
              <strong>
                {useMysteryMass
                  ? `? · ${leftArmCm} cm`
                  : `${formatDecimalSq(phys.leftMomentNcm, 1)} N·cm`}
              </strong>
            </div>
            <div>
              M₂ = F₂ · d₂ = <strong>{formatDecimalSq(phys.rightMomentNcm, 1)} N·cm</strong>
            </div>
            {!useMysteryMass && (
              <div>
                K = F₁ / F₂ = <strong>{formatDecimalSq(phys.mechanicalAdvantage, 2)}</strong>
              </div>
            )}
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
            value={mysteryInput}
            onChange={(e) => setMysteryInput(e.target.value)}
            placeholder="Masa e Pakos X në gram (g)"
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
            <strong>Lozi</strong> është një shufër e ngurtë që rrotullohet rreth një pikëmbështetjeje
            fikse. Largësia nga pikëmbështetja deri te vija e veprimit të forcës quhet{' '}
            <strong>krah i forcës (d)</strong>.
          </p>
          <div className="rounded-lg bg-slate-100 px-3 py-2 text-center font-mono text-[12px] font-semibold text-slate-800">
            F₁ · d₁ = F₂ · d₂ &nbsp;&nbsp;(M₁ = M₂)
          </div>
          <p>
            Sa më i gjatë të jetë krahu ku veprojmë me forcën tonë (<span className="font-mono">d₂</span>),
            aq më pak forcë (<span className="font-mono">F₂</span>) na duhet për të ngritur një
            ngarkesë të rëndë (<span className="font-mono">F₁</span>)!
          </p>
        </div>
      </section>
    </aside>
  );
}
