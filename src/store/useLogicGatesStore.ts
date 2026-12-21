import { create } from 'zustand';
import {
  buildPresetCircuit,
  computeAdder4,
  evaluateSteadyState,
  hasHalfAdder,
  hasNotFromNand,
  hasOrFromNand,
  hasXorCircuit,
  stepCircuit,
  type CircuitNode,
  type CircuitWire,
  type ComponentKind,
  type LogicMode,
  type LogicPresetId,
} from '../physics/logicGates';

export type LogicCameraPreset = 'overview' | 'close' | 'top' | 'side';

export interface LogicTaskStatus {
  xorTruth: boolean;
  notFromNand: boolean;
  halfAdder: boolean;
  adder0110_0111: boolean;
  orFromNand: boolean;
  overflowC4: boolean;
  ripple8: boolean;
}

export interface SignalSample {
  t: number;
  values: Record<string, 0 | 1>;
}

const INITIAL_TASKS: LogicTaskStatus = {
  xorTruth: false,
  notFromNand: false,
  halfAdder: false,
  adder0110_0111: false,
  orFromNand: false,
  overflowC4: false,
  ripple8: false,
};

interface LogicGatesStore {
  mode: LogicMode;
  nodes: CircuitNode[];
  wires: CircuitWire[];
  liveValues: Record<string, 0 | 1>;
  nextNodeId: number;
  nextWireId: number;
  selectedNodeId: string | null;
  pendingWireFrom: string | null;
  gateDelayMs: number;

  // 4-bit Ripple-Carry Adder state
  adderA: number;
  adderB: number;
  adderCin: 0 | 1;
  rippleStartedAt: number;

  // UI & Camera
  showLabels: boolean;
  showCalculations: boolean;
  cameraPreset: LogicCameraPreset;
  cameraTrigger: number;

  // Guided tasks
  tasks: LogicTaskStatus;

  // Timing history (sampled by scene/plot)
  signalHistory: SignalSample[];

  // Actions
  setMode: (mode: LogicMode) => void;
  loadPreset: (preset: LogicPresetId) => void;
  clearBoard: () => void;
  addNode: (kind: ComponentKind) => void;
  moveNode: (id: string, x: number, z: number) => void;
  removeNode: (id: string) => void;
  toggleSwitch: (id: string) => void;
  selectNode: (id: string | null) => void;
  startWireFrom: (fromNodeId: string) => void;
  finishWireTo: (toNodeId: string, toPin: number) => void;
  cancelWire: () => void;
  removeWire: (wireId: string) => void;
  tickPropagation: () => void;
  setGateDelayMs: (ms: number) => void;

  setAdderBitA: (bit: number) => void;
  setAdderBitB: (bit: number) => void;
  toggleAdderCin: () => void;
  setAdderValues: (a: number, b: number, cin: 0 | 1) => void;

  pushSignalSample: (sample: SignalSample) => void;
  setShowLabels: (v: boolean) => void;
  setShowCalculations: (v: boolean) => void;
  setCameraPreset: (p: LogicCameraPreset) => void;
  resetAll: () => void;
}

const DEFAULT_CIRCUIT = buildPresetCircuit('and_demo');

function evaluateTasks(
  prev: LogicTaskStatus,
  nodes: CircuitNode[],
  wires: CircuitWire[],
  mode: LogicMode,
  adderA: number,
  adderB: number,
  adderCin: 0 | 1
): LogicTaskStatus {
  const adder = computeAdder4(adderA, adderB, adderCin);
  const is0110Plus0111 =
    mode === 'adder4' &&
    ((adderA === 6 && adderB === 7) || (adderA === 7 && adderB === 6));
  const isOverflow = mode === 'adder4' && adder.cout === 1;
  // Ripple carry takes full 8 gate delays when carry enters at bit 0 and propagates across all 4 bits (p = 1 for all 4)
  const isFullRipple =
    mode === 'adder4' &&
    adder.cout === 1 &&
    adder.maxCarryChain >= 4;

  return {
    xorTruth: prev.xorTruth || (mode === 'breadboard' && hasXorCircuit(nodes, wires)),
    notFromNand: prev.notFromNand || (mode === 'breadboard' && hasNotFromNand(nodes, wires)),
    halfAdder: prev.halfAdder || (mode === 'breadboard' && hasHalfAdder(nodes, wires)),
    orFromNand: prev.orFromNand || (mode === 'breadboard' && hasOrFromNand(nodes, wires)),
    adder0110_0111: prev.adder0110_0111 || is0110Plus0111,
    overflowC4: prev.overflowC4 || isOverflow,
    ripple8: prev.ripple8 || isFullRipple,
  };
}

export const useLogicGatesStore = create<LogicGatesStore>((set, get) => ({
  mode: 'breadboard',
  nodes: DEFAULT_CIRCUIT.nodes,
  wires: DEFAULT_CIRCUIT.wires,
  liveValues: evaluateSteadyState(DEFAULT_CIRCUIT.nodes, DEFAULT_CIRCUIT.wires),
  nextNodeId: 10,
  nextWireId: 20,
  selectedNodeId: null,
  pendingWireFrom: null,
  gateDelayMs: 120,

  adderA: 6, // 0110
  adderB: 7, // 0111
  adderCin: 0,
  rippleStartedAt: performance.now(),

  showLabels: true,
  showCalculations: false,
  cameraPreset: 'overview',
  cameraTrigger: 0,

  tasks: INITIAL_TASKS,
  signalHistory: [],

  setMode: (mode) =>
    set((s) => ({
      mode,
      pendingWireFrom: null,
      selectedNodeId: null,
      rippleStartedAt: performance.now(),
      signalHistory: [],
      tasks: evaluateTasks(s.tasks, s.nodes, s.wires, mode, s.adderA, s.adderB, s.adderCin),
    })),

  loadPreset: (preset) => {
    const built = buildPresetCircuit(preset);
    set((s) => ({
      mode: 'breadboard',
      nodes: built.nodes,
      wires: built.wires,
      liveValues: evaluateSteadyState(built.nodes, built.wires),
      selectedNodeId: null,
      pendingWireFrom: null,
      signalHistory: [],
      nextNodeId: s.nextNodeId + 15,
      nextWireId: s.nextWireId + 20,
      tasks: evaluateTasks(
        s.tasks,
        built.nodes,
        built.wires,
        'breadboard',
        s.adderA,
        s.adderB,
        s.adderCin
      ),
    }));
  },

  clearBoard: () =>
    set({
      mode: 'breadboard',
      nodes: [],
      wires: [],
      liveValues: {},
      selectedNodeId: null,
      pendingWireFrom: null,
      signalHistory: [],
    }),

  addNode: (kind) =>
    set((s) => {
      const id = `n${s.nextNodeId}`;
      const countSame = s.nodes.filter((n) => n.kind === kind).length;
      const defaultX =
        kind === 'switch' ? -2.1 : kind === 'lamp' ? 2.0 : ((countSame % 3) - 1) * 0.7;
      const defaultZ = -0.9 + ((countSame * 0.55) % 1.9);
      const label =
        kind === 'switch'
          ? String.fromCharCode(65 + (countSame % 6))
          : kind === 'lamp'
            ? `Q${countSame + 1}`
            : kind.toUpperCase();
      const node: CircuitNode = {
        id,
        kind,
        label,
        x: Math.max(-2.55, Math.min(2.55, defaultX)),
        z: Math.max(-1.15, Math.min(1.15, defaultZ)),
        state: kind === 'switch' ? 0 : undefined,
      };
      const nodes = [...s.nodes, node];
      return {
        mode: 'breadboard',
        nodes,
        nextNodeId: s.nextNodeId + 1,
        selectedNodeId: id,
        liveValues: { ...s.liveValues, [id]: 0 },
        tasks: evaluateTasks(s.tasks, nodes, s.wires, 'breadboard', s.adderA, s.adderB, s.adderCin),
      };
    }),

  moveNode: (id, x, z) =>
    set((s) => ({
      nodes: s.nodes.map((n) =>
        n.id === id
          ? {
              ...n,
              x: Math.max(-2.65, Math.min(2.65, x)),
              z: Math.max(-1.2, Math.min(1.2, z)),
            }
          : n
      ),
    })),

  removeNode: (id) =>
    set((s) => {
      const nodes = s.nodes.filter((n) => n.id !== id);
      const wires = s.wires.filter((w) => w.fromNodeId !== id && w.toNodeId !== id);
      return {
        nodes,
        wires,
        selectedNodeId: s.selectedNodeId === id ? null : s.selectedNodeId,
        pendingWireFrom: s.pendingWireFrom === id ? null : s.pendingWireFrom,
        liveValues: evaluateSteadyState(nodes, wires),
        tasks: evaluateTasks(s.tasks, nodes, wires, s.mode, s.adderA, s.adderB, s.adderCin),
      };
    }),

  toggleSwitch: (id) =>
    set((s) => {
      const nodes = s.nodes.map((n) =>
        n.id === id && n.kind === 'switch' ? { ...n, state: (n.state === 1 ? 0 : 1) as 0 | 1 } : n
      );
      return {
        nodes,
        liveValues: {
          ...s.liveValues,
          [id]: nodes.find((n) => n.id === id)?.state ?? 0,
        },
        tasks: evaluateTasks(s.tasks, nodes, s.wires, s.mode, s.adderA, s.adderB, s.adderCin),
      };
    }),

  selectNode: (selectedNodeId) => set({ selectedNodeId }),

  startWireFrom: (fromNodeId) =>
    set((s) => ({
      pendingWireFrom: s.pendingWireFrom === fromNodeId ? null : fromNodeId,
      selectedNodeId: fromNodeId,
    })),

  finishWireTo: (toNodeId, toPin) =>
    set((s) => {
      if (!s.pendingWireFrom || s.pendingWireFrom === toNodeId) {
        return { pendingWireFrom: null };
      }
      // Replace any existing wire attached to the same input pin
      const filtered = s.wires.filter(
        (w) => !(w.toNodeId === toNodeId && w.toPin === toPin)
      );
      const newWire: CircuitWire = {
        id: `w${s.nextWireId}`,
        fromNodeId: s.pendingWireFrom,
        toNodeId,
        toPin,
      };
      const wires = [...filtered, newWire];
      return {
        wires,
        nextWireId: s.nextWireId + 1,
        pendingWireFrom: null,
        tasks: evaluateTasks(s.tasks, s.nodes, wires, s.mode, s.adderA, s.adderB, s.adderCin),
      };
    }),

  cancelWire: () => set({ pendingWireFrom: null }),

  removeWire: (wireId) =>
    set((s) => {
      const wires = s.wires.filter((w) => w.id !== wireId);
      return {
        wires,
        tasks: evaluateTasks(s.tasks, s.nodes, wires, s.mode, s.adderA, s.adderB, s.adderCin),
      };
    }),

  tickPropagation: () => {
    const s = get();
    if (s.mode !== 'breadboard') return;
    const next = stepCircuit(s.nodes, s.wires, s.liveValues);
    let changed = false;
    for (const k of Object.keys(next)) {
      if (next[k] !== s.liveValues[k]) {
        changed = true;
        break;
      }
    }
    if (changed) {
      set({ liveValues: next });
    }
  },

  setGateDelayMs: (ms) =>
    set({ gateDelayMs: Math.max(20, Math.min(300, Math.round(ms))) }),

  setAdderBitA: (bit) =>
    set((s) => {
      const adderA = s.adderA ^ (1 << bit);
      return {
        adderA,
        rippleStartedAt: performance.now(),
        tasks: evaluateTasks(s.tasks, s.nodes, s.wires, s.mode, adderA, s.adderB, s.adderCin),
      };
    }),

  setAdderBitB: (bit) =>
    set((s) => {
      const adderB = s.adderB ^ (1 << bit);
      return {
        adderB,
        rippleStartedAt: performance.now(),
        tasks: evaluateTasks(s.tasks, s.nodes, s.wires, s.mode, s.adderA, s.adderB, s.adderCin),
      };
    }),

  toggleAdderCin: () =>
    set((s) => {
      const adderCin = (s.adderCin === 1 ? 0 : 1) as 0 | 1;
      return {
        adderCin,
        rippleStartedAt: performance.now(),
        tasks: evaluateTasks(s.tasks, s.nodes, s.wires, s.mode, s.adderA, s.adderB, adderCin),
      };
    }),

  setAdderValues: (a, b, cin) =>
    set((s) => {
      const adderA = Math.max(0, Math.min(15, Math.round(a)));
      const adderB = Math.max(0, Math.min(15, Math.round(b)));
      return {
        mode: 'adder4',
        adderA,
        adderB,
        adderCin: cin,
        rippleStartedAt: performance.now(),
        tasks: evaluateTasks(s.tasks, s.nodes, s.wires, 'adder4', adderA, adderB, cin),
      };
    }),

  pushSignalSample: (sample) =>
    set((s) => {
      const next = [...s.signalHistory, sample];
      if (next.length > 64) next.shift();
      return { signalHistory: next };
    }),

  setShowLabels: (showLabels) => set({ showLabels }),
  setShowCalculations: (showCalculations) => set({ showCalculations }),
  setCameraPreset: (cameraPreset) =>
    set((s) => ({ cameraPreset, cameraTrigger: s.cameraTrigger + 1 })),

  resetAll: () => {
    const built = buildPresetCircuit('and_demo');
    set({
      mode: 'breadboard',
      nodes: built.nodes,
      wires: built.wires,
      liveValues: evaluateSteadyState(built.nodes, built.wires),
      selectedNodeId: null,
      pendingWireFrom: null,
      gateDelayMs: 120,
      adderA: 6,
      adderB: 7,
      adderCin: 0,
      rippleStartedAt: performance.now(),
      signalHistory: [],
      tasks: INITIAL_TASKS,
    });
  },
}));
