import {
  BatteryCharging,
  CheckCircle2,
  Circle,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import {
  CELL_R_INT_OHM,
  LOAD_OPTIONS,
  RPROG_OPTIONS,
  USB_VOLTAGE_V,
  computeBatteryTelemetry,
  formatSimDuration,
} from '../physics/lithiumBattery';
import { useLithiumBatteryStore } from '../store/useLithiumBatteryStore';
import { LithiumBatteryPlots } from './LithiumBatteryPlots';

export function LithiumBatterySidebar() {
  const mode = useLithiumBatteryStore((s) => s.mode);
  const chargeMa = useLithiumBatteryStore((s) => s.chargeMa);
  const loadKind = useLithiumBatteryStore((s) => s.loadKind);
  const protectionEnabled = useLithiumBatteryStore((s) => s.protectionEnabled);
  const timeScale = useLithiumBatteryStore((s) => s.timeScale);
  const soc = useLithiumBatteryStore((s) => s.soc);
  const tempC = useLithiumBatteryStore((s) => s.tempC);
  const simHours = useLithiumBatteryStore((s) => s.simHours);
  const protectionTripped = useLithiumBatteryStore((s) => s.protectionTripped);
  const showCalculations = useLithiumBatteryStore((s) => s.showCalculations);
  const tasks = useLithiumBatteryStore((s) => s.tasks);

  const setMode = useLithiumBatteryStore((s) => s.setMode);
  const setChargeMa = useLithiumBatteryStore((s) => s.setChargeMa);
  const setLoadKind = useLithiumBatteryStore((s) => s.setLoadKind);
  const setProtectionEnabled = useLithiumBatteryStore((s) => s.setProtectionEnabled);
  const setTimeScale = useLithiumBatteryStore((s) => s.setTimeScale);
  const setShowCalculations = useLithiumBatteryStore((s) => s.setShowCalculations);
  const resetAll = useLithiumBatteryStore((s) => s.resetAll);

  const tel = computeBatteryTelemetry(mode, chargeMa, loadKind, protectionEnabled, {
    soc,
    tempC,
    simHours,
    protectionTripped,
  });

  const taskList = [
    { done: tasks.sawCcToCv, label: 'Kariko qelizën dhe vëzhgo kalimin CC → CV (4,2 V)' },
    { done: tasks.chargedFullBlueLed, label: 'Kariko deri në fund (ndizet LED-i blu STBY)' },
    { done: tasks.dischargedMotorUvlo, label: 'Shkarko me motorin derisa mbrojtja ta ndalë (< 2,5 V)' },
    { done: tasks.shortWithProtection, label: 'Testo lidhje të shkurtër ME mbrojtje DW01' },
    { done: tasks.shortWithoutProtection, label: 'Testo lidhje të shkurtër PA mbrojtje (T > 70 °C)' },
  ];
  const doneCount = taskList.filter((t) => t.done).length;

  return (
    <aside className="flex h-[48vh] w-full shrink-0 flex-col border-t border-slate-200 bg-white lg:h-full lg:w-[400px] lg:border-t-0 lg:border-l">
      {/* Header */}
      <div className="flex shrink-0 items-center justify-between border-b border-slate-200 px-4 py-3">
        <div>
          <h1 className="text-[15px] font-bold text-slate-900">
            Bateria litium dhe karikuesi
          </h1>
          <p className="text-[11.5px] text-slate-500">
            Qeliza 18650 (3,7 V / 4,2 V) · TP4056 + DW01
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
              Tensioni U
            </div>
            <div className="mt-0.5 font-mono text-[17px] font-bold text-violet-300">
              {tel.terminalV.toFixed(2)} <span className="text-[10.5px] text-slate-300">V</span>
            </div>
          </div>
          <div className="rounded-xl bg-slate-900 p-2.5 text-white">
            <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
              Rryma I
            </div>
            <div className="mt-0.5 font-mono text-[17px] font-bold text-amber-300">
              {tel.absCurrentA.toFixed(2)} <span className="text-[10.5px] text-slate-300">A</span>
            </div>
          </div>
          <div className="rounded-xl bg-slate-900 p-2.5 text-white">
            <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
              Mbushur (SoC)
            </div>
            <div className="mt-0.5 font-mono text-[17px] font-bold text-emerald-400">
              {(soc * 100).toFixed(0)} <span className="text-[10.5px] text-slate-300">%</span>
            </div>
          </div>
          <div className="rounded-xl bg-slate-900 p-2.5 text-white">
            <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
              Temperatura
            </div>
            <div
              className={`mt-0.5 font-mono text-[17px] font-bold ${
                tempC > 65 ? 'text-rose-400' : 'text-sky-300'
              }`}
            >
              {tempC.toFixed(1)} <span className="text-[10.5px] text-slate-300">°C</span>
            </div>
          </div>
        </div>

        {/* Status Pill + Sim Time */}
        <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px]">
          <span className="font-bold text-slate-700">{tel.statusLabel}</span>
          <span className="font-mono text-slate-500">{formatSimDuration(simHours)}</span>
        </div>

        {/* Operating Mode */}
        <section className="space-y-1.5">
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-500">
            <BatteryCharging className="h-3.5 w-3.5 text-indigo-600" />
            <span>Çfarë bën qeliza</span>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                { id: 'idle', label: 'Pushim' },
                { id: 'charge', label: 'Karikohet' },
                { id: 'discharge', label: 'Shkarkohet' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setMode(opt.id)}
                className={`rounded-lg border px-2 py-2 text-[11.5px] font-bold transition ${
                  mode === opt.id
                    ? opt.id === 'charge'
                      ? 'border-emerald-600 bg-emerald-600 text-white'
                      : opt.id === 'discharge'
                        ? 'border-amber-500 bg-amber-500 text-white'
                        : 'border-slate-800 bg-slate-800 text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </section>

        {/* RPROG Charge Current */}
        <section className="space-y-1.5">
          <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
            Rryma e karikimit (RPROG)
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {RPROG_OPTIONS.map((opt) => {
              const active = chargeMa === opt.currentMa;
              return (
                <button
                  key={opt.currentMa}
                  type="button"
                  onClick={() => setChargeMa(opt.currentMa)}
                  className={`rounded-lg border px-1.5 py-1.5 text-center text-[10.5px] font-bold transition ${
                    active
                      ? 'border-indigo-600 bg-indigo-600 text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <div>{opt.label}</div>
                  <div className={active ? 'text-indigo-100' : 'text-slate-400'}>
                    ({opt.resistorLabel})
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Load Selector */}
        <section className="space-y-1.5">
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-500">
            <Zap className="h-3.5 w-3.5 text-amber-500" />
            <span>Ngarkesa</span>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {LOAD_OPTIONS.map((l) => {
              const active = loadKind === l.id;
              return (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => setLoadKind(l.id)}
                  className={`rounded-lg border px-2 py-2 text-[10.5px] font-bold transition ${
                    active
                      ? l.id === 'short'
                        ? 'border-rose-600 bg-rose-600 text-white'
                        : 'border-amber-500 bg-amber-500 text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {l.shortLabel}
                </button>
              );
            })}
          </div>
          <p className="text-[10.5px] text-slate-500">
            {LOAD_OPTIONS.find((l) => l.id === loadKind)?.description}
          </p>
        </section>

        {/* Protection Circuit Toggle + Speed */}
        <section className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setProtectionEnabled(!protectionEnabled)}
            className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-[11.5px] font-bold transition ${
              protectionEnabled
                ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                : 'border-rose-400 bg-rose-50 text-rose-800'
            }`}
          >
            {protectionEnabled ? (
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
            ) : (
              <ShieldAlert className="h-4 w-4 text-rose-600" />
            )}
            <span>Mbrojtja: {protectionEnabled ? 'PO' : 'JO'}</span>
          </button>

          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5">
            <span className="text-[10.5px] font-semibold text-slate-600">Koha</span>
            <select
              value={timeScale}
              onChange={(e) => setTimeScale(Number(e.target.value))}
              className="rounded bg-white px-1.5 py-0.5 font-mono text-[11px] font-bold text-slate-800"
            >
              <option value={150}>×150</option>
              <option value={900}>×900</option>
              <option value={1800}>×1800</option>
            </select>
          </div>
        </section>

        {/* Plots */}
        <LithiumBatteryPlots />

        {/* Calculations Toggle */}
        <section className="rounded-xl border border-slate-200 bg-slate-50 p-2.5">
          <label className="flex cursor-pointer items-center gap-2 text-[11.5px] font-semibold text-slate-700">
            <input
              type="checkbox"
              checked={showCalculations}
              onChange={(e) => setShowCalculations(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600"
            />
            <span>Shfaq llogaritjet</span>
          </label>
          {showCalculations && (
            <div className="mt-2 space-y-1 font-mono text-[10.5px] text-slate-700">
              <div>
                U = U_ocv + I · {CELL_R_INT_OHM} Ω = {tel.terminalV.toFixed(2)} V
              </div>
              <div>
                P_çip = ({USB_VOLTAGE_V} V − U) · I = {tel.chipPowerW.toFixed(2)} W
              </div>
              <div>
                P_brendshme = I² · R_int = {tel.internalHeatW.toFixed(2)} W
              </div>
              <div>
                Efikasiteti η = {tel.efficiencyPct.toFixed(0)}% · C-rate = {tel.cRate.toFixed(2)} C
              </div>
            </div>
          )}
        </section>

        {/* Guided Tasks */}
        <section className="space-y-1.5 rounded-xl border border-slate-200 p-3">
          <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
            Detyrat {doneCount} / {taskList.length}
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
        </section>

        {/* Short Theory Notes */}
        <section className="rounded-xl border border-slate-200 bg-slate-50/60 p-3 text-[11.5px] leading-relaxed text-slate-600">
          <div className="mb-1 font-bold text-slate-800">Pak teori</div>
          Karikuesi linear <strong>TP4056</strong> e karikon qelizën 18650 në dy faza:
          së pari me rrymë konstante (<strong>CC</strong>), pastaj mban{' '}
          <strong>4,2 V</strong> konstant (<strong>CV</strong>) derisa rryma bie në{' '}
          <code>100 mA</code> (ndizet LED-i blu). Moduli <strong>DW01 + MOSFET</strong>{' '}
          e mbron qelizën duke shkëputur rrymën nën <code>2,5 V</code> dhe mbi{' '}
          <code>3 A</code>.
        </section>
      </div>
    </aside>
  );
}
