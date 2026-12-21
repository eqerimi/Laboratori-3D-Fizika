import { CheckCircle2, Circle, Radio, RotateCcw, Trash2 } from 'lucide-react';
import {
  BARRIERS,
  REMOTE_COMMANDS,
  WAVELENGTHS,
  computeInfraredRemote,
} from '../physics/infraredRemote';
import { useInfraredRemoteStore } from '../store/useInfraredRemoteStore';
import { InfraredRemotePlots } from './InfraredRemotePlots';

export function InfraredRemoteSidebar() {
  const wavelengthId = useInfraredRemoteStore((s) => s.wavelengthId);
  const barrierId = useInfraredRemoteStore((s) => s.barrierId);
  const commandId = useInfraredRemoteStore((s) => s.commandId);
  const tvPoweredOn = useInfraredRemoteStore((s) => s.tvPoweredOn);
  const tvVolume = useInfraredRemoteStore((s) => s.tvVolume);
  const tvChannel = useInfraredRemoteStore((s) => s.tvChannel);
  const tvMuted = useInfraredRemoteStore((s) => s.tvMuted);
  const distanceCm = useInfraredRemoteStore((s) => s.distanceCm);
  const angleDeg = useInfraredRemoteStore((s) => s.angleDeg);
  const powerPct = useInfraredRemoteStore((s) => s.powerPct);
  const showCalculations = useInfraredRemoteStore((s) => s.showCalculations);
  const measurements = useInfraredRemoteStore((s) => s.measurements);
  const tasks = useInfraredRemoteStore((s) => s.tasks);
  const mysteryGuess = useInfraredRemoteStore((s) => s.mysteryGuess);
  const mysteryFeedback = useInfraredRemoteStore((s) => s.mysteryFeedback);

  const setWavelengthId = useInfraredRemoteStore((s) => s.setWavelengthId);
  const setBarrierId = useInfraredRemoteStore((s) => s.setBarrierId);
  const setCommandId = useInfraredRemoteStore((s) => s.setCommandId);
  const setDistanceCm = useInfraredRemoteStore((s) => s.setDistanceCm);
  const setAngleDeg = useInfraredRemoteStore((s) => s.setAngleDeg);
  const setPowerPct = useInfraredRemoteStore((s) => s.setPowerPct);
  const setShowCalculations = useInfraredRemoteStore((s) => s.setShowCalculations);
  const recordMeasurement = useInfraredRemoteStore((s) => s.recordMeasurement);
  const clearMeasurements = useInfraredRemoteStore((s) => s.clearMeasurements);
  const setMysteryGuess = useInfraredRemoteStore((s) => s.setMysteryGuess);
  const checkMysteryFilter = useInfraredRemoteStore((s) => s.checkMysteryFilter);
  const resetAll = useInfraredRemoteStore((s) => s.resetAll);

  const phys = computeInfraredRemote(
    wavelengthId,
    barrierId,
    commandId,
    distanceCm,
    angleDeg,
    powerPct
  );

  const taskList = [
    { done: tasks.measuredBaseline, label: 'Mat sinjalin në ajër (θ ≈ 0°)' },
    { done: tasks.testedInverseSquare, label: 'Testo ligjin 1/r² në r ≥ 75 cm' },
    { done: tasks.testedAngle, label: 'Përkul telekomandën (|θ| ≥ 30°)' },
    { done: tasks.testedPlasticIr, label: 'Vendos Plastikën IR të zezë' },
    { done: tasks.testedAluminum, label: 'Blloko rrezen me fletë alumini' },
    { done: tasks.solvedMystery, label: 'Gjej tejdukshmërinë e ? Filtri X' },
  ];

  return (
    <aside className="flex h-[48vh] w-full shrink-0 flex-col border-t border-slate-200 bg-white lg:h-full lg:w-[400px] lg:border-t-0 lg:border-l">
      {/* Header */}
      <div className="flex shrink-0 items-center justify-between border-b border-slate-200 px-4 py-3">
        <div>
          <h1 className="text-[15px] font-bold text-slate-900">
            Rrezatimi IR &amp; Telekomanda
          </h1>
          <p className="text-[11.5px] text-slate-500">
            Modeli 3D Hisense VIDAA · Optika &amp; Valët EM
          </p>
        </div>
        <button
          type="button"
          onClick={resetAll}
          title="Rivendos"
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:bg-slate-50"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 space-y-4 overflow-y-auto px-4 py-3.5 text-[12.5px]">
        {/* Digital Readouts */}
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-xl bg-slate-900 p-2.5 text-white">
            <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
              Ndriçimi E
            </div>
            <div className="mt-0.5 font-mono text-[17px] font-bold text-emerald-400">
              {phys.measuredIrradianceMwM2.toFixed(1)}{' '}
              <span className="text-[10.5px] text-slate-300">mW/m²</span>
            </div>
          </div>
          <div className="rounded-xl bg-slate-900 p-2.5 text-white">
            <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
              Tejdukshmëria T
            </div>
            <div className="mt-0.5 font-mono text-[17px] font-bold text-sky-400">
              {phys.barrier.isMystery
                ? '?'
                : `${(phys.transmittance * 100).toFixed(0)}%`}
            </div>
          </div>
          <div className="rounded-xl bg-slate-900 p-2.5 text-white">
            <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
              Frekuenca f
            </div>
            <div className="mt-0.5 font-mono text-[14px] font-bold text-indigo-300">
              {phys.frequencyTHz.toFixed(0)} THz ({phys.photonEnergyEv.toFixed(2)} eV)
            </div>
          </div>
          <div className="rounded-xl bg-slate-900 p-2.5 text-white">
            <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
              Marrësi TV
            </div>
            <div
              className={`mt-0.5 font-mono text-[13.5px] font-bold ${
                !tvPoweredOn
                  ? 'text-rose-400'
                  : phys.tvDecoded
                    ? 'text-emerald-400'
                    : phys.receiverTriggered
                      ? 'text-amber-400'
                      : 'text-rose-400'
              }`}
            >
              {!tvPoweredOn
                ? 'STANDBY (FIKUR)'
                : phys.tvDecoded
                  ? `OK · ${phys.command.label}`
                  : phys.receiverTriggered
                    ? 'JO IR'
                    : 'PA SINJAL'}
            </div>
          </div>
        </div>

        {/* Remote Command Buttons */}
        <section className="space-y-1.5">
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-500">
            <Radio className="h-3.5 w-3.5 text-indigo-600" />
            <span>Shtyp butonin në telekomandë</span>
          </div>
          <div className="grid grid-cols-5 gap-1">
            {REMOTE_COMMANDS.map((cmd) => {
              const active = commandId === cmd.id;
              const isPower = cmd.id === 'power';
              return (
                <button
                  key={cmd.id}
                  type="button"
                  onClick={() => setCommandId(cmd.id)}
                  className={`rounded-lg border px-1.5 py-1.5 text-[10.5px] font-bold transition ${
                    isPower
                      ? tvPoweredOn
                        ? 'border-rose-600 bg-rose-600 text-white hover:bg-rose-700'
                        : 'border-slate-700 bg-slate-800 text-rose-300 hover:bg-slate-700'
                      : active
                        ? 'border-indigo-600 bg-indigo-600 text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {cmd.label}
                </button>
              );
            })}
          </div>
          <div className="flex items-center justify-between text-[11px] text-slate-500">
            <span>
              Kodi NEC:{' '}
              <code className="font-mono text-slate-700">{phys.command.hexCode}</code> ·{' '}
              {phys.command.tvAction}
            </span>
          </div>
          <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-mono text-[10.5px]">
            <span className="flex items-center gap-1.5 font-bold">
              <span
                className={`inline-block h-2 w-2 rounded-full ${
                  tvPoweredOn ? 'bg-emerald-500' : 'bg-rose-500'
                }`}
              />
              <span className={tvPoweredOn ? 'text-emerald-700' : 'text-rose-700'}>
                {tvPoweredOn ? 'TV NDEZUR' : 'TV FIKUR'}
              </span>
            </span>
            <span className="text-slate-600">
              CH {tvChannel} ·{' '}
              {tvMuted ? (
                <span className="font-bold text-amber-600">MUTE</span>
              ) : (
                `VOL ${tvVolume}%`
              )}
            </span>
          </div>
        </section>

        {/* Wavelength Selector */}
        <section className="space-y-1.5">
          <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
            Gjatësia e valës (λ)
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {WAVELENGTHS.map((w) => {
              const active = wavelengthId === w.id;
              return (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => setWavelengthId(w.id)}
                  className={`rounded-lg border px-2 py-1.5 text-left text-[11.5px] font-semibold transition ${
                    active
                      ? 'border-indigo-600 bg-indigo-50 text-indigo-900'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {w.shortLabel}
                </button>
              );
            })}
          </div>
          <p className="text-[11px] text-slate-500">{phys.wavelength.description}</p>
        </section>

        {/* Barrier Selector */}
        <section className="space-y-1.5">
          <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
            Pengesa / Filtri ndërmjet
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {BARRIERS.map((b) => {
              const active = barrierId === b.id;
              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setBarrierId(b.id)}
                  className={`rounded-lg border px-2 py-1.5 text-left text-[11.5px] font-semibold transition ${
                    active
                      ? b.isMystery
                        ? 'border-indigo-600 bg-indigo-600 text-white'
                        : 'border-slate-800 bg-slate-800 text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {b.name}
                </button>
              );
            })}
          </div>
          <p className="text-[11px] text-slate-500">{phys.barrier.description}</p>
        </section>

        {/* Distance, Angle, Power Sliders */}
        <section className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
          <div>
            <div className="mb-1 flex justify-between text-[11.5px] font-semibold text-slate-700">
              <span>Distanca r</span>
              <span className="font-mono text-indigo-700">{distanceCm} cm</span>
            </div>
            <input
              type="range"
              min={15}
              max={120}
              step={1}
              value={distanceCm}
              onChange={(e) => setDistanceCm(Number(e.target.value))}
              className="w-full accent-indigo-600"
            />
          </div>
          <div>
            <div className="mb-1 flex justify-between text-[11.5px] font-semibold text-slate-700">
              <span>Këndi i telekomandës θ</span>
              <span className="font-mono text-indigo-700">{angleDeg}°</span>
            </div>
            <input
              type="range"
              min={-60}
              max={60}
              step={1}
              value={angleDeg}
              onChange={(e) => setAngleDeg(Number(e.target.value))}
              className="w-full accent-indigo-600"
            />
          </div>
          <div>
            <div className="mb-1 flex justify-between text-[11.5px] font-semibold text-slate-700">
              <span>Fuqia e diodës IR</span>
              <span className="font-mono text-indigo-700">{powerPct}%</span>
            </div>
            <input
              type="range"
              min={25}
              max={150}
              step={5}
              value={powerPct}
              onChange={(e) => setPowerPct(Number(e.target.value))}
              className="w-full accent-indigo-600"
            />
          </div>
        </section>

        {/* Record Controls + Plots */}
        <section className="space-y-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={recordMeasurement}
              className="flex-1 rounded-lg bg-indigo-600 px-3 py-2 text-[12px] font-bold text-white shadow-xs transition hover:bg-indigo-700"
            >
              Regjistro matjen
            </button>
            <button
              type="button"
              onClick={clearMeasurements}
              disabled={measurements.length === 0}
              className="flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-2 text-[11.5px] font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-40"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
          <InfraredRemotePlots />
        </section>

        {/* Measurement Table */}
        {measurements.length > 0 && (
          <section className="overflow-hidden rounded-xl border border-slate-200">
            <table className="w-full text-left text-[11px]">
              <thead className="bg-slate-100 text-slate-600">
                <tr>
                  <th className="px-2 py-1">r (cm)</th>
                  <th className="px-2 py-1">θ</th>
                  <th className="px-2 py-1">Pengesa</th>
                  <th className="px-2 py-1 text-right">E (mW/m²)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {measurements.slice(-6).map((m) => (
                  <tr key={m.id}>
                    <td className="px-2 py-1 font-mono">{m.distanceCm}</td>
                    <td className="px-2 py-1 font-mono">{m.angleDeg}°</td>
                    <td className="px-2 py-1">
                      {BARRIERS.find((b) => b.id === m.barrierId)?.shortName}
                    </td>
                    <td className="px-2 py-1 text-right font-mono font-semibold">
                      {m.irradianceMwM2.toFixed(1)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}

        {/* Calculation Breakdown Toggle */}
        <section className="rounded-xl border border-slate-200 bg-slate-50 p-2.5">
          <label className="flex cursor-pointer items-center gap-2 text-[11.5px] font-semibold text-slate-700">
            <input
              type="checkbox"
              checked={showCalculations}
              onChange={(e) => setShowCalculations(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600"
            />
            <span>Shfaq llogaritjen</span>
          </label>
          {showCalculations && (
            <div className="mt-2 space-y-1 font-mono text-[11px] text-slate-700">
              <div>
                E₀ = I · cos²·²(θ) / r² = {phys.intensityMwSr.toFixed(1)} ·{' '}
                {phys.angularFactor.toFixed(2)} / ({phys.distanceM.toFixed(2)})² ={' '}
                {phys.freeSpaceIrradianceMwM2.toFixed(1)} mW/m²
              </div>
              <div>
                E = E₀ · T = {phys.freeSpaceIrradianceMwM2.toFixed(1)} ·{' '}
                {phys.barrier.isMystery ? '?' : phys.transmittance.toFixed(2)} ={' '}
                {phys.measuredIrradianceMwM2.toFixed(1)} mW/m²
              </div>
            </div>
          )}
        </section>

        {/* Guided Tasks */}
        <section className="space-y-1.5 rounded-xl border border-slate-200 p-3">
          <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
            Detyrat e udhëzuara
          </div>
          <ul className="space-y-1.5">
            {taskList.map((t, i) => (
              <li key={i} className="flex items-start gap-2 text-[11.5px]">
                {t.done ? (
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                ) : (
                  <Circle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-300" />
                )}
                <span className={t.done ? 'text-emerald-800 line-through' : 'text-slate-700'}>
                  {t.label}
                </span>
              </li>
            ))}
          </ul>

          {/* Mystery Filter Check */}
          <div className="mt-2.5 border-t border-slate-200 pt-2.5">
            <div className="mb-1 text-[11px] font-bold text-indigo-800">
              Sfida: Gjej T (%) për ? Filtri X
            </div>
            <div className="flex gap-1.5">
              <input
                type="text"
                inputMode="decimal"
                placeholder="p.sh. 42"
                value={mysteryGuess}
                onChange={(e) => setMysteryGuess(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono text-[12px] focus:border-indigo-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={checkMysteryFilter}
                className="shrink-0 rounded-lg bg-indigo-600 px-3 py-1.5 text-[11.5px] font-bold text-white hover:bg-indigo-700"
              >
                Kontrollo
              </button>
            </div>
            {mysteryFeedback && (
              <p
                className={`mt-1.5 text-[11px] font-semibold ${
                  mysteryFeedback.correct ? 'text-emerald-700' : 'text-amber-700'
                }`}
              >
                {mysteryFeedback.message}
              </p>
            )}
          </div>
        </section>

        {/* Short Theory Notes */}
        <section className="rounded-xl border border-slate-200 bg-slate-50/60 p-3 text-[11.5px] leading-relaxed text-slate-600">
          <div className="mb-1 font-bold text-slate-800">Shënim teorik</div>
          Telekomandat TV përdorin rrezatim <strong>infrakuq (940 nm)</strong> të
          moduluar me frekuencë bartëse <strong>38 kHz</strong>. Kur distanca{' '}
          <code>r</code> dyfishohet, intensiteti i sinjalit zvogëlohet{' '}
          <strong>4 herë</strong> (ligji i katrorit të kundërt).
        </section>
      </div>
    </aside>
  );
}
