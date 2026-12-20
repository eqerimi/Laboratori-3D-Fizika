---
name: physics-3d-lab-builder
description: >-
  Designs, proposes, and builds interactive 3D physics laboratory experiments and
  animations with realistic classroom instruments, live 2D data plots, guided
  student tasks, and mystery specimen challenges. Use this skill whenever the
  user asks to brainstorm, propose, plan, create, or add a physics experiment,
  3D lab simulation, or realistic 3D scientific apparatus.
---

# Physics 3D Lab Builder

Use this skill to propose new physics experiment concepts or build production-grade interactive 3D physics laboratories in React, TypeScript, Zustand, and Three.js (`@react-three/fiber` + `@react-three/drei`).

## Choose the Workflow Mode

1. **Mode A — Ideation / Experiment Proposal Only**
   - Trigger: The user asks to *propose*, *brainstorm*, or *suggest* a physics experiment idea (or invokes `/plan` before coding).
   - Action: Follow [experiment-blueprint-template.md](./references/experiment-blueprint-template.md) to deliver a structured 7-part pedagogical and 3D hardware blueprint tailored to the requested grade level and language. Wait for user confirmation before writing code.

2. **Mode B — Full 3D Lab Implementation**
   - Trigger: The user approves a proposed experiment or asks to build/add a 3D physics lab or upgrade 3D instruments.
   - Action: Follow both [experiment-blueprint-template.md](./references/experiment-blueprint-template.md) and [realistic-3d-hardware-patterns.md](./references/realistic-3d-hardware-patterns.md), then execute Steps 1–5 below.

---

## Implementation Steps (Mode B)

### Step 0: Standalone Project Setup (Only if no Vite + R3F app exists yet)
- If working in an empty or non-3D project, scaffold **Vite + React 18 + TypeScript + Tailwind CSS (`@tailwindcss/vite`) + Zustand + Three.js (`three`, `@types/three`, `@react-three/fiber`, `@react-three/drei`) + `lucide-react`**.
- Create reusable `src/scene/DigitalDisplay.tsx` and `src/scene/RealisticLabInstruments.tsx` primitives (`BananaTerminal`, `RotaryKnob`, sloped/tilted meter consoles) before building the experiment scene.

### Step 1: Pure Physics Module (`src/physics/<lab>.ts`)
- Keep all physics math 100% decoupled from Three.js and React.
- Export material/medium tables, physical constants appropriate to the target grade (e.g., $g = 10\text{ N/kg}$ for Grade 6 or exact SI constants for high school), a pure `compute<Lab>(...)` state function, and curve-fitting helpers.
- Include one **Mystery Specimen (`? X`)** with `isMystery: true`.

### Step 2: Reactive Store (`src/store/use<Lab>Store.ts`)
- Store independent variables (sliders/selectors/mode toggles), view toggles (`showLabels`, `showVectors` / `showFieldLines`, `showCalculations`), `cameraPreset`, `cameraTrigger`, recorded measurement arrays, and progressive guided-task flags.
- Include a `checkMystery...` action validating student numeric predictions within `±3–5%` relative tolerance.
- **Anti-spoiler rule:** When the mystery specimen `? X` is active, mask direct answers (like unknown density, mass, or work function) as `?` on UI cards and 3D analyzer screens while still showing realistic sensor measurements (like force, displaced volume, or current) so students must derive the unknown.

### Step 3: Realistic 3D Laboratory Scene (`src/scene/<Lab>Scene.tsx`)
Read [realistic-3d-hardware-patterns.md](./references/realistic-3d-hardware-patterns.md) and enforce these rules:
- **No plain colored boxes for instruments:** Build authentic classroom hardware — sloped/tilted meter consoles, molded bezels, rubber bench feet, cooling louvers, rotary knobs (`RotaryKnob`), rocker/toggle switches, 4mm safety banana sockets (`BananaTerminal`), cast-iron retort stands, cross-clamp bossheads, calibrated `CanvasTexture` scales/LCDs, and spare specimen trays on the wooden bench.
- **60fps animation without React re-renders:** Read live store values via `use<Lab>Store.getState()` inside `useFrame` for damped spring needles, tilting beams, gravity-plumb hanging weights (`rotation.z = -beamRotZ`), floating/sinking bodies, and particle streams.
- **Instanced pools:** Always set `frustumCulled={false}` on dynamic `<instancedMesh>` components and dispose procedural geometries and `CanvasTexture` instances on unmount.
- **Camera & `<Html>` labels:** Provide `OrbitControls` + 4–5 smooth-lerping camera presets (`overview`, 2–3 apparatus/instrument close-ups, `top`). Frame `overview` so the entire bench fits at `1440×900` next to the `~400px` sidebar with zero left/right clipping and non-overlapping `<Html>` pill labels.

### Step 4: 2D Plots, Sidebar & App Switcher
- **`src/components/<Lab>Plots.tsx`:** Build two retina-scaled (`window.devicePixelRatio`) HTML5 `<canvas>` 2D charts showing gridlines, axes, a dashed theoretical curve, a live operating dot, recorded points, and fitted slope/constant readouts.
- **`src/components/<Lab>Sidebar.tsx`:** Include concise intro, mode toggle, material/parameter controls with fine-step pill buttons, dark digital readout cards, measurement recording/clearing + table, `Shfaq llogaritjen` / calculation breakdown toggle, 6–7 auto-validated guided tasks + Mystery `? X` check form, and short theory notes.
- **Layout stability:** Always keep `min-w-0` on `<main>` (and its flex wrapper) and `shrink-0` on `<aside>` so Three.js canvas sizing never collapses the sidebar when scrolling.
- **`src/App.tsx`:** Register the new experiment pill in the top header switcher, wire its camera presets and bottom-left status/vector toggles, and update `document.title` dynamically.

### Step 5: Mandatory Validation
1. **Build & Type Check:** Run `npm run build` (`tsc && vite build`) and resolve all TypeScript or Vite errors until exit code is `0`.
2. **Dev Server Startup (Windows PowerShell note):** Start Vite directly with `npx vite --port 5173 --strictPort` (avoid `npm run dev -- --port 5173` in PowerShell 5.1, which strips `--` and passes `5173` as a directory path).
3. **Visual Browser Verification (`1440×900`):**
   - Verify `0` console/page errors and `0` failed network requests.
   - Confirm full bench framing in `overview` (no clipped apparatus on left/right edges, no overlapping 3D pill labels) and verify scrolling the sidebar preserves its `~400px` width.
   - Test interactive controls, physical mode switch, point recording on both 2D plots, camera preset transitions, and switching across lab tabs.
