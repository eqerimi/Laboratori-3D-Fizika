export type ComponentKind = 'switch' | 'lamp' | 'and' | 'or' | 'not' | 'xor' | 'nand';

export type LogicMode = 'breadboard' | 'adder4';

export type LogicPresetId =
  | 'and_demo'
  | 'half_adder'
  | 'full_adder'
  | 'not_from_nand'
  | 'or_from_nand';

export interface ComponentSpec {
  kind: ComponentKind;
  label: string;
  shortLabel: string;
  inputs: number;
  hasOutput: boolean;
  color: string;
  accent: string;
  description: string;
}

export const COMPONENT_SPECS: Record<ComponentKind, ComponentSpec> = {
  switch: {
    kind: 'switch',
    label: 'Çelësi',
    shortLabel: 'SW',
    inputs: 0,
    hasOutput: true,
    color: '#334155',
    accent: '#22c55e',
    description: 'Burim binar (0 = poshtë/off, 1 = lart/on).',
  },
  lamp: {
    kind: 'lamp',
    label: 'Llamba',
    shortLabel: 'LED',
    inputs: 1,
    hasOutput: false,
    color: '#1e293b',
    accent: '#facc15',
    description: 'Tregon daljen: e ndezur (1) ose e fikur (0).',
  },
  and: {
    kind: 'and',
    label: 'Porta AND',
    shortLabel: 'AND',
    inputs: 2,
    hasOutput: true,
    color: '#1e293b',
    accent: '#38bdf8',
    description: 'Dalja është 1 vetëm kur TË GJITHA hyrjet janë 1.',
  },
  or: {
    kind: 'or',
    label: 'Porta OR',
    shortLabel: 'OR',
    inputs: 2,
    hasOutput: true,
    color: '#1e293b',
    accent: '#a78bfa',
    description: 'Dalja është 1 kur SË PAKU NJË hyrje është 1.',
  },
  not: {
    kind: 'not',
    label: 'Porta NOT',
    shortLabel: 'NOT',
    inputs: 1,
    hasOutput: true,
    color: '#1e293b',
    accent: '#fb7185',
    description: 'Përmbys sinjalin: 0 → 1 dhe 1 → 0.',
  },
  xor: {
    kind: 'xor',
    label: 'Porta XOR',
    shortLabel: 'XOR',
    inputs: 2,
    hasOutput: true,
    color: '#1e293b',
    accent: '#34d399',
    description: 'Dalja është 1 kur hyrjet janë TË NDRYSHME.',
  },
  nand: {
    kind: 'nand',
    label: 'Porta NAND',
    shortLabel: 'NAND',
    inputs: 2,
    hasOutput: true,
    color: '#1e293b',
    accent: '#fb923c',
    description: 'Portë universale: e kundërta e AND.',
  },
};

export const COMPONENT_SHELF: ComponentKind[] = [
  'switch',
  'lamp',
  'and',
  'or',
  'not',
  'xor',
  'nand',
];

export interface CircuitNode {
  id: string;
  kind: ComponentKind;
  label: string;
  x: number; // Board local X (-2.8 .. 2.8)
  z: number; // Board local Z (-1.35 .. 1.35)
  state?: 0 | 1; // Only for 'switch'
}

export interface CircuitWire {
  id: string;
  fromNodeId: string;
  toNodeId: string;
  toPin: number; // 0 or 1
}

export function evalGate(kind: ComponentKind, inputs: (0 | 1)[]): 0 | 1 {
  const a = inputs[0] ?? 0;
  const b = inputs[1] ?? 0;
  switch (kind) {
    case 'and':
      return a === 1 && b === 1 ? 1 : 0;
    case 'or':
      return a === 1 || b === 1 ? 1 : 0;
    case 'not':
      return a === 1 ? 0 : 1;
    case 'xor':
      return a !== b ? 1 : 0;
    case 'nand':
      return a === 1 && b === 1 ? 0 : 1;
    case 'lamp':
      return a;
    case 'switch':
    default:
      return a;
  }
}

/**
 * Evaluate the steady-state binary value of every node on the breadboard.
 * Iterates up to nodes.length + 2 passes to support arbitrary DAGs cleanly.
 */
export function evaluateSteadyState(
  nodes: CircuitNode[],
  wires: CircuitWire[],
  switchOverrides?: Record<string, 0 | 1>
): Record<string, 0 | 1> {
  const values: Record<string, 0 | 1> = {};
  for (const n of nodes) {
    if (n.kind === 'switch') {
      values[n.id] = switchOverrides?.[n.id] ?? n.state ?? 0;
    } else {
      values[n.id] = 0;
    }
  }

  const incoming: Record<string, CircuitWire[]> = {};
  for (const w of wires) {
    if (!incoming[w.toNodeId]) incoming[w.toNodeId] = [];
    incoming[w.toNodeId].push(w);
  }

  const maxPasses = Math.max(4, nodes.length + 2);
  for (let pass = 0; pass < maxPasses; pass++) {
    let changed = false;
    for (const n of nodes) {
      if (n.kind === 'switch') continue;
      const spec = COMPONENT_SPECS[n.kind];
      const inputs: (0 | 1)[] = Array(spec.inputs).fill(0);
      const wiresIn = incoming[n.id] ?? [];
      for (const w of wiresIn) {
        if (w.toPin >= 0 && w.toPin < spec.inputs) {
          inputs[w.toPin] = values[w.fromNodeId] ?? 0;
        }
      }
      const nextVal = evalGate(n.kind, inputs);
      if (nextVal !== values[n.id]) {
        values[n.id] = nextVal;
        changed = true;
      }
    }
    if (!changed) break;
  }

  return values;
}

/**
 * Single discrete propagation step used for realistic gate-delay animations.
 */
export function stepCircuit(
  nodes: CircuitNode[],
  wires: CircuitWire[],
  prevValues: Record<string, 0 | 1>
): Record<string, 0 | 1> {
  const next: Record<string, 0 | 1> = {};
  const incoming: Record<string, CircuitWire[]> = {};
  for (const w of wires) {
    if (!incoming[w.toNodeId]) incoming[w.toNodeId] = [];
    incoming[w.toNodeId].push(w);
  }

  for (const n of nodes) {
    if (n.kind === 'switch') {
      next[n.id] = n.state ?? 0;
    } else {
      const spec = COMPONENT_SPECS[n.kind];
      const inputs: (0 | 1)[] = Array(spec.inputs).fill(0);
      const wiresIn = incoming[n.id] ?? [];
      for (const w of wiresIn) {
        if (w.toPin >= 0 && w.toPin < spec.inputs) {
          inputs[w.toPin] = prevValues[w.fromNodeId] ?? 0;
        }
      }
      next[n.id] = evalGate(n.kind, inputs);
    }
  }
  return next;
}

export interface TruthTableData {
  switches: CircuitNode[];
  lamps: CircuitNode[];
  rows: { inputs: (0 | 1)[]; outputs: (0 | 1)[]; isCurrent: boolean }[];
}

export function computeTruthTable(
  nodes: CircuitNode[],
  wires: CircuitWire[],
  maxSwitches = 4
): TruthTableData | null {
  const switches = nodes.filter((n) => n.kind === 'switch');
  const lamps = nodes.filter((n) => n.kind === 'lamp');
  if (switches.length === 0 || lamps.length === 0) return null;

  const activeSwitches = switches.slice(0, maxSwitches);
  const numRows = 1 << activeSwitches.length;
  const rows: TruthTableData['rows'] = [];

  for (let mask = 0; mask < numRows; mask++) {
    const overrides: Record<string, 0 | 1> = {};
    const inputs: (0 | 1)[] = [];
    let isCurrent = true;
    for (let i = 0; i < activeSwitches.length; i++) {
      const bit = ((mask >> (activeSwitches.length - 1 - i)) & 1) as 0 | 1;
      overrides[activeSwitches[i].id] = bit;
      inputs.push(bit);
      if ((activeSwitches[i].state ?? 0) !== bit) isCurrent = false;
    }
    const vals = evaluateSteadyState(nodes, wires, overrides);
    const outputs = lamps.map((l) => vals[l.id] ?? 0);
    rows.push({ inputs, outputs, isCurrent });
  }

  return { switches: activeSwitches, lamps, rows };
}

/** 4-Bit Ripple-Carry Adder Calculation */
export interface FullAdderStage {
  index: number;
  a: 0 | 1;
  b: 0 | 1;
  cin: 0 | 1;
  p: 0 | 1; // a XOR b
  g: 0 | 1; // a AND b
  sum: 0 | 1;
  cout: 0 | 1;
  delaySteps: number; // Cumulative gate delays for carry out
}

export interface Adder4Result {
  a: number;
  b: number;
  cin: 0 | 1;
  stages: FullAdderStage[];
  sum4: number;
  cout: 0 | 1;
  total: number;
  binaryA: string;
  binaryB: string;
  binarySum: string;
  maxCarryChain: number;
  totalDelaySteps: number;
}

export function toBin4(n: number): string {
  return (Math.max(0, Math.min(15, n)) & 0xf).toString(2).padStart(4, '0');
}

export function computeAdder4(a: number, b: number, cin: 0 | 1): Adder4Result {
  const clampA = Math.max(0, Math.min(15, Math.round(a)));
  const clampB = Math.max(0, Math.min(15, Math.round(b)));
  const stages: FullAdderStage[] = [];
  let c: 0 | 1 = cin;
  let sum4 = 0;

  let rippleChain = 0;
  let maxCarryChain = 0;

  for (let i = 0; i < 4; i++) {
    const ai = ((clampA >> i) & 1) as 0 | 1;
    const bi = ((clampB >> i) & 1) as 0 | 1;
    const p = (ai ^ bi) as 0 | 1;
    const g = (ai & bi) as 0 | 1;
    const sum = (p ^ c) as 0 | 1;
    const cout = (g | (p & c)) as 0 | 1;

    if (p === 1) {
      rippleChain += 1;
    } else if (g === 1) {
      rippleChain = 1;
    } else {
      rippleChain = 0;
    }
    if (cout === 1 && rippleChain > maxCarryChain) {
      maxCarryChain = rippleChain;
    }

    if (sum === 1) sum4 |= 1 << i;
    stages.push({
      index: i,
      a: ai,
      b: bi,
      cin: c,
      p,
      g,
      sum,
      cout,
      delaySteps: (i + 1) * 2,
    });
    c = cout;
  }

  return {
    a: clampA,
    b: clampB,
    cin,
    stages,
    sum4,
    cout: c,
    total: sum4 + c * 16,
    binaryA: toBin4(clampA),
    binaryB: toBin4(clampB),
    binarySum: `${c}${toBin4(sum4)}`,
    maxCarryChain,
    totalDelaySteps: 8,
  };
}

/** Built-in Example Circuit Presets */
export function buildPresetCircuit(preset: LogicPresetId): {
  nodes: CircuitNode[];
  wires: CircuitWire[];
} {
  if (preset === 'and_demo') {
    return {
      nodes: [
        { id: 'sw1', kind: 'switch', label: 'A', x: -2.0, z: -0.5, state: 1 },
        { id: 'sw2', kind: 'switch', label: 'B', x: -2.0, z: 0.5, state: 0 },
        { id: 'g1', kind: 'and', label: 'AND', x: 0.0, z: 0.0 },
        { id: 'l1', kind: 'lamp', label: 'Q', x: 1.9, z: 0.0 },
      ],
      wires: [
        { id: 'w1', fromNodeId: 'sw1', toNodeId: 'g1', toPin: 0 },
        { id: 'w2', fromNodeId: 'sw2', toNodeId: 'g1', toPin: 1 },
        { id: 'w3', fromNodeId: 'g1', toNodeId: 'l1', toPin: 0 },
      ],
    };
  }

  if (preset === 'half_adder') {
    return {
      nodes: [
        { id: 'sw1', kind: 'switch', label: 'A', x: -2.1, z: -0.55, state: 1 },
        { id: 'sw2', kind: 'switch', label: 'B', x: -2.1, z: 0.55, state: 1 },
        { id: 'g1', kind: 'xor', label: 'XOR', x: -0.1, z: -0.55 },
        { id: 'g2', kind: 'and', label: 'AND', x: -0.1, z: 0.55 },
        { id: 'l1', kind: 'lamp', label: 'S', x: 1.95, z: -0.55 },
        { id: 'l2', kind: 'lamp', label: 'C', x: 1.95, z: 0.55 },
      ],
      wires: [
        { id: 'w1', fromNodeId: 'sw1', toNodeId: 'g1', toPin: 0 },
        { id: 'w2', fromNodeId: 'sw2', toNodeId: 'g1', toPin: 1 },
        { id: 'w3', fromNodeId: 'sw1', toNodeId: 'g2', toPin: 0 },
        { id: 'w4', fromNodeId: 'sw2', toNodeId: 'g2', toPin: 1 },
        { id: 'w5', fromNodeId: 'g1', toNodeId: 'l1', toPin: 0 },
        { id: 'w6', fromNodeId: 'g2', toNodeId: 'l2', toPin: 0 },
      ],
    };
  }

  if (preset === 'not_from_nand') {
    return {
      nodes: [
        { id: 'sw1', kind: 'switch', label: 'A', x: -1.9, z: 0.0, state: 0 },
        { id: 'g1', kind: 'nand', label: 'NAND', x: 0.0, z: 0.0 },
        { id: 'l1', kind: 'lamp', label: '¬A', x: 1.9, z: 0.0 },
      ],
      wires: [
        { id: 'w1', fromNodeId: 'sw1', toNodeId: 'g1', toPin: 0 },
        { id: 'w2', fromNodeId: 'sw1', toNodeId: 'g1', toPin: 1 },
        { id: 'w3', fromNodeId: 'g1', toNodeId: 'l1', toPin: 0 },
      ],
    };
  }

  if (preset === 'or_from_nand') {
    return {
      nodes: [
        { id: 'sw1', kind: 'switch', label: 'A', x: -2.25, z: -0.6, state: 0 },
        { id: 'sw2', kind: 'switch', label: 'B', x: -2.25, z: 0.6, state: 1 },
        { id: 'g1', kind: 'nand', label: 'N1', x: -0.75, z: -0.6 },
        { id: 'g2', kind: 'nand', label: 'N2', x: -0.75, z: 0.6 },
        { id: 'g3', kind: 'nand', label: 'N3', x: 0.85, z: 0.0 },
        { id: 'l1', kind: 'lamp', label: 'A+B', x: 2.25, z: 0.0 },
      ],
      wires: [
        { id: 'w1', fromNodeId: 'sw1', toNodeId: 'g1', toPin: 0 },
        { id: 'w2', fromNodeId: 'sw1', toNodeId: 'g1', toPin: 1 },
        { id: 'w3', fromNodeId: 'sw2', toNodeId: 'g2', toPin: 0 },
        { id: 'w4', fromNodeId: 'sw2', toNodeId: 'g2', toPin: 1 },
        { id: 'w5', fromNodeId: 'g1', toNodeId: 'g3', toPin: 0 },
        { id: 'w6', fromNodeId: 'g2', toNodeId: 'g3', toPin: 1 },
        { id: 'w7', fromNodeId: 'g3', toNodeId: 'l1', toPin: 0 },
      ],
    };
  }

  // Full Adder (default rich preset)
  return {
    nodes: [
      { id: 'sw1', kind: 'switch', label: 'A', x: -2.35, z: -0.85, state: 1 },
      { id: 'sw2', kind: 'switch', label: 'B', x: -2.35, z: 0.0, state: 0 },
      { id: 'sw3', kind: 'switch', label: 'Cin', x: -2.35, z: 0.85, state: 1 },
      { id: 'g1', kind: 'xor', label: 'XOR1', x: -0.85, z: -0.65 },
      { id: 'g2', kind: 'and', label: 'AND1', x: -0.85, z: 0.55 },
      { id: 'g3', kind: 'xor', label: 'XOR2', x: 0.7, z: -0.8 },
      { id: 'g4', kind: 'and', label: 'AND2', x: 0.7, z: 0.1 },
      { id: 'g5', kind: 'or', label: 'OR', x: 1.55, z: 0.65 },
      { id: 'l1', kind: 'lamp', label: 'S', x: 2.35, z: -0.8 },
      { id: 'l2', kind: 'lamp', label: 'Cout', x: 2.35, z: 0.65 },
    ],
    wires: [
      { id: 'w1', fromNodeId: 'sw1', toNodeId: 'g1', toPin: 0 },
      { id: 'w2', fromNodeId: 'sw2', toNodeId: 'g1', toPin: 1 },
      { id: 'w3', fromNodeId: 'sw1', toNodeId: 'g2', toPin: 0 },
      { id: 'w4', fromNodeId: 'sw2', toNodeId: 'g2', toPin: 1 },
      { id: 'w5', fromNodeId: 'g1', toNodeId: 'g3', toPin: 0 },
      { id: 'w6', fromNodeId: 'sw3', toNodeId: 'g3', toPin: 1 },
      { id: 'w7', fromNodeId: 'g1', toNodeId: 'g4', toPin: 0 },
      { id: 'w8', fromNodeId: 'sw3', toNodeId: 'g4', toPin: 1 },
      { id: 'w9', fromNodeId: 'g4', toNodeId: 'g5', toPin: 0 },
      { id: 'w10', fromNodeId: 'g2', toNodeId: 'g5', toPin: 1 },
      { id: 'w11', fromNodeId: 'g3', toNodeId: 'l1', toPin: 0 },
      { id: 'w12', fromNodeId: 'g5', toNodeId: 'l2', toPin: 0 },
    ],
  };
}

/** Check if breadboard contains a working NOT built solely from NAND */
export function hasNotFromNand(nodes: CircuitNode[], wires: CircuitWire[]): boolean {
  const nands = nodes.filter((n) => n.kind === 'nand');
  const switches = nodes.filter((n) => n.kind === 'switch');
  const lamps = nodes.filter((n) => n.kind === 'lamp');
  if (nands.length === 0 || switches.length === 0 || lamps.length === 0) return false;
  return nands.some((nand) => {
    const w0 = wires.find((w) => w.toNodeId === nand.id && w.toPin === 0);
    const w1 = wires.find((w) => w.toNodeId === nand.id && w.toPin === 1);
    return w0 && w1 && w0.fromNodeId === w1.fromNodeId;
  });
}

/** Check if breadboard has an OR built from 3 NAND gates */
export function hasOrFromNand(nodes: CircuitNode[], wires: CircuitWire[]): boolean {
  const nands = nodes.filter((n) => n.kind === 'nand');
  if (nands.length < 3) return false;
  const switches = nodes.filter((n) => n.kind === 'switch');
  const lamps = nodes.filter((n) => n.kind === 'lamp');
  if (switches.length < 2 || lamps.length < 1) return false;
  const s0 = switches[0].id;
  const s1 = switches[1].id;
  const combos: [(0 | 1), (0 | 1), (0 | 1)][] = [
    [0, 0, 0],
    [0, 1, 1],
    [1, 0, 1],
    [1, 1, 1],
  ];
  return lamps.some((lamp) =>
    combos.every(([a, b, expected]) => {
      const vals = evaluateSteadyState(nodes, wires, { [s0]: a, [s1]: b });
      return vals[lamp.id] === expected;
    })
  );
}

/** Check if breadboard implements a Half Adder (XOR -> S, AND -> C) */
export function hasHalfAdder(nodes: CircuitNode[], wires: CircuitWire[]): boolean {
  const switches = nodes.filter((n) => n.kind === 'switch');
  const lamps = nodes.filter((n) => n.kind === 'lamp');
  if (switches.length < 2 || lamps.length < 2) return false;
  const s0 = switches[0].id;
  const s1 = switches[1].id;
  const hasXor = nodes.some((n) => n.kind === 'xor');
  const hasAnd = nodes.some((n) => n.kind === 'and');
  if (!hasXor || !hasAnd) return false;
  const combos: [(0 | 1), (0 | 1), (0 | 1), (0 | 1)][] = [
    [0, 0, 0, 0],
    [0, 1, 1, 0],
    [1, 0, 1, 0],
    [1, 1, 0, 1],
  ];
  let matchedSum = false;
  let matchedCarry = false;
  for (const lamp of lamps) {
    if (
      combos.every(([a, b, sum]) => evaluateSteadyState(nodes, wires, { [s0]: a, [s1]: b })[lamp.id] === sum)
    ) {
      matchedSum = true;
    }
    if (
      combos.every(([a, b, , c]) => evaluateSteadyState(nodes, wires, { [s0]: a, [s1]: b })[lamp.id] === c)
    ) {
      matchedCarry = true;
    }
  }
  return matchedSum && matchedCarry;
}

/** Check if breadboard computes XOR truth table */
export function hasXorCircuit(nodes: CircuitNode[], wires: CircuitWire[]): boolean {
  const switches = nodes.filter((n) => n.kind === 'switch');
  const lamps = nodes.filter((n) => n.kind === 'lamp');
  if (switches.length < 2 || lamps.length < 1) return false;
  const s0 = switches[0].id;
  const s1 = switches[1].id;
  const combos: [(0 | 1), (0 | 1), (0 | 1)][] = [
    [0, 0, 0],
    [0, 1, 1],
    [1, 0, 1],
    [1, 1, 0],
  ];
  return lamps.some((lamp) =>
    combos.every(([a, b, expected]) => evaluateSteadyState(nodes, wires, { [s0]: a, [s1]: b })[lamp.id] === expected)
  );
}
