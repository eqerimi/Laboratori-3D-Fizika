import {
  CheckCircle2,
  Circle,
  Cpu,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import {
  COMPONENT_SHELF,
  COMPONENT_SPECS,
  computeAdder4,
  computeTruthTable,
  type LogicPresetId,
} from '../physics/logicGates';
import { useLogicGatesStore } from '../store/useLogicGatesStore';
import { LogicGatesPlots } from './LogicGatesPlots';

export function LogicGatesSidebar() {
  const mode = useLogicGatesStore((s) => s.mode);
  const nodes = useLogicGatesStore((s) => s.nodes);
  const wires = useLogicGatesStore((s) => s.wires);
  const selectedNodeId = useLogicGatesStore((s) => s.selectedNodeId);
  const pendingWireFrom = useLogicGatesStore((s) => s.pendingWireFrom);
  const gateDelayMs = useLogicGatesStore((s) => s.gateDelayMs);
  const adderA = useLogicGatesStore((s) => s.adderA);
  const adderB = useLogicGatesStore((s) => s.adderB);
  const adderCin = useLogicGatesStore((s) => s.adderCin);
  const showCalculations = useLogicGatesStore((s) => s.showCalculations);
  const tasks = useLogicGatesStore((s) => s.tasks);

  const setMode = useLogicGatesStore((s) => s.setMode);
  const loadPreset = useLogicGatesStore((s) => s.loadPreset);
  const clearBoard = useLogicGatesStore((s) => s.clearBoard);
  const addNode = useLogicGatesStore((s) => s.addNode);
  const removeNode = useLogicGatesStore((s) => s.removeNode);
  const toggleSwitch = useLogicGatesStore((s) => s.toggleSwitch);
  const cancelWire = useLogicGatesStore((s) => s.cancelWire);
  const setGateDelayMs = useLogicGatesStore((s) => s.setGateDelayMs);
  const setAdderBitA = useLogicGatesStore((s) => s.setAdderBitA);
  const setAdderBitB = useLogicGatesStore((s) => s.setAdderBitB);
  const toggleAdderCin = useLogicGatesStore((s) => s.toggleAdderCin);
  const setAdderValues = useLogicGatesStore((s) => s.setAdderValues);
  const setShowCalculations = useLogicGatesStore((s) => s.setShowCalculations);
  const resetAll = useLogicGatesStore((s) => s.resetAll);

  const selectedNode = nodes.find((n) => n.id === selectedNodeId) ?? null;
  const truthTable = mode === 'breadboard' ? computeTruthTable(nodes, wires) : null;
  const adder = computeAdder4(adderA, adderB, adderCin);

  const presets: { id: LogicPresetId; label: string }[] = [
    { id: 'and_demo', label: 'Porta AND' },
    { id: 'half_adder', label: 'Gjysëm-mbledhës' },
    { id: 'full_adder', label: 'Mbledhësi i plotë' },
    { id: 'not_from_nand', label: 'NOT nga NAND' },
    { id: 'or_from_nand', label: 'OR nga NAND' },
  ];

  const taskList = [
    { done: tasks.xorTruth, label: 'Ndërto dhe testo tabelën e portës XOR' },
    { done: tasks.notFromNand, label: 'Ndërto portën NOT duke përdorur NAND' },
    { done: tasks.halfAdder, label: 'Ndërto gjysëm-mbledhësin (XOR + AND)' },
    { done: tasks.adder0110_0111, label: 'Llogarit 0110 + 0111 në mbledhësin 4-bitësh' },
    { done: tasks.orFromNand, label: 'Ndërto portën OR vetëm me porta NAND' },
    { done: tasks.overflowC4, label: 'Shkakto tejkalim 4-bitësh (C4 = 1)' },
    { done: tasks.ripple8, label: 'Përhapje e plotë e mbartjes (≥ 8 vonesa)' },
  ];
  const doneCount = taskList.filter((t) => t.done).length;

  return (
    <aside className="flex h-[48vh] w-full shrink-0 flex-col border-t border-slate-200 bg-white lg:h-full lg:w-[400px] lg:border-t-0 lg:border-l">
      {/* Header */}
      <div className="flex shrink-0 items-center justify-between border-b border-slate-200 px-4 py-3">
        <div>
          <h1 className="text-[15px] font-bold text-slate-900">
            Portat logjike &amp; mbledhësi binar
          </h1>
          <p className="text-[11.5px] text-slate-500">
            Tabela e montimit 3D · Mbledhësi 4-bitësh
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
        {/* Mode Switcher */}
        <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setMode('breadboard')}
            className={`rounded-lg px-2.5 py-2 text-[11.5px] font-bold transition ${
              mode === 'breadboard'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Tabela e montimit
          </button>
          <button
            type="button"
            onClick={() => setMode('adder4')}
            className={`rounded-lg px-2.5 py-2 text-[11.5px] font-bold transition ${
              mode === 'adder4'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Mbledhësi 4-bitësh
          </button>
        </div>

        {/* Digital Readouts */}
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-xl bg-slate-900 p-2.5 text-white">
            <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
              {mode === 'breadboard' ? 'Komponentë / Tela' : 'Shuma Binar'}
            </div>
            <div className="mt-0.5 font-mono text-[16px] font-bold text-emerald-400">
              {mode === 'breadboard'
                ? `${nodes.length} / ${wires.length}`
                : `${adder.binarySum}`}
            </div>
          </div>
          <div className="rounded-xl bg-slate-900 p-2.5 text-white">
            <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
              {mode === 'breadboard' ? 'Vonesa t_p' : 'Totali Decimal'}
            </div>
            <div className="mt-0.5 font-mono text-[16px] font-bold text-sky-400">
              {mode === 'breadboard'
                ? `${gateDelayMs} ms`
                : `${adder.total} (C4=${adder.cout})`}
            </div>
          </div>
        </div>

        {mode === 'breadboard' ? (
          <>
            {/* Component Shelf */}
            <section className="space-y-1.5">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-500">
                <Cpu className="h-3.5 w-3.5 text-indigo-600" />
                <span>Rafti i komponentëve</span>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {COMPONENT_SHELF.map((kind) => {
                  const spec = COMPONENT_SPECS[kind];
                  return (
                    <button
                      key={kind}
                      type="button"
                      onClick={() => addNode(kind)}
                      className="flex flex-col items-center gap-0.5 rounded-lg border border-slate-200 bg-slate-50 px-1.5 py-2 text-[10.5px] font-bold text-slate-700 transition hover:border-indigo-400 hover:bg-indigo-50"
                    >
                      <Plus className="h-3 w-3 text-indigo-600" />
                      <span>{spec.shortLabel}</span>
                    </button>
                  );
                })}
              </div>
              <p className="text-[10.5px] text-slate-500">
                Kliko pinin e daljes (djathtas) pastaj pinin e hyrjes (majtas) për lidhje me tel.
              </p>
            </section>

            {/* Pending Wire Banner */}
            {pendingWireFrom && (
              <div className="flex items-center justify-between rounded-lg border border-sky-300 bg-sky-50 px-3 py-2 text-[11.5px] font-semibold text-sky-900">
                <span>Duke lidhur telin nga {nodes.find((n) => n.id === pendingWireFrom)?.label}...</span>
                <button
                  type="button"
                  onClick={cancelWire}
                  className="rounded-md p-0.5 text-sky-700 hover:bg-sky-100"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {/* Selected Node Card */}
            {selectedNode && (
              <section className="flex items-center justify-between rounded-xl border border-indigo-200 bg-indigo-50/70 px-3 py-2">
                <div>
                  <div className="text-[12px] font-bold text-indigo-950">
                    {COMPONENT_SPECS[selectedNode.kind].label} ({selectedNode.label})
                  </div>
                  <div className="text-[10.5px] text-indigo-800/80">
                    {COMPONENT_SPECS[selectedNode.kind].description}
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  {selectedNode.kind === 'switch' && (
                    <button
                      type="button"
                      onClick={() => toggleSwitch(selectedNode.id)}
                      className="rounded-md bg-emerald-600 px-2 py-1 text-[10.5px] font-bold text-white hover:bg-emerald-700"
                    >
                      {selectedNode.state === 1 ? '1 → 0' : '0 → 1'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => removeNode(selectedNode.id)}
                    title="Fshi"
                    className="rounded-md border border-rose-200 bg-white p-1.5 text-rose-600 hover:bg-rose-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </section>
            )}

            {/* Example Circuits */}
            <section className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wide text-slate-500">
                <span>Qarqe shembull</span>
                <button
                  type="button"
                  onClick={clearBoard}
                  className="text-[10.5px] font-semibold text-rose-600 hover:underline"
                >
                  Pastro tabelën
                </button>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {presets.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => loadPreset(p.id)}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-left text-[11.5px] font-semibold text-slate-700 transition hover:border-indigo-400 hover:bg-indigo-50"
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </section>
          </>
        ) : (
          /* 4-Bit Ripple-Carry Adder Controls */
          <section className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
            <div>
              <div className="mb-1 flex justify-between text-[11.5px] font-bold text-slate-700">
                <span>Numri A (A₃A₂A₁A₀)</span>
                <span className="font-mono text-emerald-700">
                  {adder.binaryA} ({adderA})
                </span>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {[3, 2, 1, 0].map((bit) => {
                  const on = ((adderA >> bit) & 1) === 1;
                  return (
                    <button
                      key={bit}
                      type="button"
                      onClick={() => setAdderBitA(bit)}
                      className={`rounded-lg border py-1.5 font-mono text-[12px] font-bold transition ${
                        on
                          ? 'border-emerald-600 bg-emerald-600 text-white'
                          : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      A{bit}={on ? 1 : 0}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="mb-1 flex justify-between text-[11.5px] font-bold text-slate-700">
                <span>Numri B (B₃B₂B₁B₀)</span>
                <span className="font-mono text-sky-700">
                  {adder.binaryB} ({adderB})
                </span>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {[3, 2, 1, 0].map((bit) => {
                  const on = ((adderB >> bit) & 1) === 1;
                  return (
                    <button
                      key={bit}
                      type="button"
                      onClick={() => setAdderBitB(bit)}
                      className={`rounded-lg border py-1.5 font-mono text-[12px] font-bold transition ${
                        on
                          ? 'border-sky-600 bg-sky-600 text-white'
                          : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      B{bit}={on ? 1 : 0}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={toggleAdderCin}
                className={`rounded-lg border px-3 py-1.5 font-mono text-[11.5px] font-bold transition ${
                  adderCin === 1
                    ? 'border-amber-500 bg-amber-500 text-white'
                    : 'border-slate-300 bg-white text-slate-700'
                }`}
              >
                Cin = {adderCin}
              </button>
              <button
                type="button"
                onClick={() => setAdderValues(15, 0, 1)}
                className="rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 text-[11px] font-bold text-indigo-800 hover:bg-indigo-100"
              >
                Testo 1111 + 0000 + 1
              </button>
            </div>
          </section>
        )}

        {/* Gate Propagation Delay Slider */}
        <section className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
          <div className="mb-1 flex justify-between text-[11.5px] font-semibold text-slate-700">
            <span>Vonesa e portës (t_p)</span>
            <span className="font-mono text-indigo-700">{gateDelayMs} ms</span>
          </div>
          <input
            type="range"
            min={20}
            max={300}
            step={10}
            value={gateDelayMs}
            onChange={(e) => setGateDelayMs(Number(e.target.value))}
            className="w-full accent-indigo-600"
          />
          <p className="mt-1 text-[10.5px] text-slate-500">
            E ngadalësuar për vëzhgim. Në procesorët modernë t_p është &lt; 1 ns.
          </p>
        </section>

        {/* Live Plots */}
        <LogicGatesPlots />

        {/* Automatic Truth Table */}
        {truthTable && (
          <section className="overflow-hidden rounded-xl border border-slate-200">
            <div className="bg-slate-100 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-600">
              Tabela e vërtetësisë ({truthTable.rows.length} rreshta)
            </div>
            <table className="w-full text-center font-mono text-[11px]">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  {truthTable.switches.map((sw) => (
                    <th key={sw.id} className="px-1.5 py-1">
                      {sw.label}
                    </th>
                  ))}
                  {truthTable.lamps.map((l) => (
                    <th key={l.id} className="bg-amber-50/60 px-1.5 py-1 text-amber-900">
                      {l.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {truthTable.rows.map((row, rIdx) => (
                  <tr
                    key={rIdx}
                    className={row.isCurrent ? 'bg-indigo-50 font-bold text-indigo-900' : ''}
                  >
                    {row.inputs.map((v, i) => (
                      <td key={i} className="px-1.5 py-1">
                        {v}
                      </td>
                    ))}
                    {row.outputs.map((v, i) => (
                      <td
                        key={i}
                        className={`px-1.5 py-1 ${
                          v === 1 ? 'font-bold text-emerald-700' : 'text-slate-400'
                        }`}
                      >
                        {v}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}

        {/* Calculation Breakdown */}
        <section className="rounded-xl border border-slate-200 bg-slate-50 p-2.5">
          <label className="flex cursor-pointer items-center gap-2 text-[11.5px] font-semibold text-slate-700">
            <input
              type="checkbox"
              checked={showCalculations}
              onChange={(e) => setShowCalculations(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600"
            />
            <span>Shfaq ekuacionet logjike</span>
          </label>
          {showCalculations && (
            <div className="mt-2 space-y-1 font-mono text-[10.5px] text-slate-700">
              <div>S_i = A_i ⊕ B_i ⊕ C_i</div>
              <div>C_(i+1) = (A_i · B_i) + (C_i · (A_i ⊕ B_i))</div>
              <div>
                Vonesa e mbartjes (4 bit): 8 × {gateDelayMs} ms = {8 * gateDelayMs} ms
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
          Qarqet digjitale punojnë me dy gjendje: <strong>1</strong> (sinjal / lart)
          dhe <strong>0</strong> (pa sinjal / poshtë). Porta <strong>NAND</strong>{' '}
          është <em>universale</em>: çdo funksion logjik (si NOT, AND, OR) mund të
          ndërtohet vetëm me porta NAND. Duke lidhur 4 mbledhës të plotë në varg
          formohet <strong>mbledhësi 4-bitësh</strong> ku mbartja përhapet nga biti
          më i ulët te më i larti.
        </section>
      </div>
    </aside>
  );
}
