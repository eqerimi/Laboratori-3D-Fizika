# Realistic 3D Laboratory Hardware & Layout Patterns

Reference guide for building lifelike Three.js (`@react-three/fiber` + `@react-three/drei`) physics instruments that match the existing `Laboratori-3D-Fizika` visual standard.

---

## 1. Reusable Hardware Primitives
If `src/scene/RealisticLabInstruments.tsx` and `src/scene/DigitalDisplay.tsx` already exist in the project, reuse them; in a brand-new standalone project, create them using these industrial-design specs:
- **`BananaTerminal`:** Brass hex washer + color-coded insulated 4mm collar (`#dc2626` red, `#16a34a` green, `#2563eb` blue, `#0f172a` black) + optional inserted shrouded banana plug boot with tapered strain relief.
- **`RotaryKnob`:** Dark skirt base + knurled cylinder + brushed aluminum top cap + white indicator stripe rotating smoothly with the controlled parameter (`angleRad` mapped across `[-2.1, +2.1]`).
- **Sloped & Tilted Instrument Consoles:**
  - *Classroom Moving-Coil Meters:* Two-tone console (`#1e293b` lower terminal deck + `#e2e8f0` upper case) with a `-25°` sloped front bezel, curved `CanvasTexture` scale + anti-parallax mirror band, physical 3D red needle driven by spring-damped physics, clear glass window (`MeshPhysicalMaterial` with `opacity: 0.14`, `clearcoat: 1`), and forward-angled banana jacks (`rotation={[Math.PI / 2.4, 0, 0]}`) so plugs never block the dial.
  - *Handheld/Benchtop Digital Analyzers:* Ruggedized dark holster (`#1e293b`) propped at `~68°` (`rotation={[-0.36, 0, 0]}`) on a rear fold-out bail stand, brushed silver faceplate (`#dbe2ec`), high-contrast `CanvasTexture` LCD (`512×340` with `anisotropy = 4` and `SRGBColorSpace`), and tactile colored keypad buttons below the screen.
- **Support Stands & Glassware:**
  - *Cast-Iron Retort Stands:* Stepped Hammerite base (`#27364b`) with 4 rubber feet, hex locknut, brushed stainless rod (`#e2e8f0`, `metalness: 0.9`), and die-cast cross-clamp bossheads with T-bar thumbscrews.
  - *Borosilicate Glass Vessels:* `MeshPhysicalMaterial` (`transparent`, `opacity: 0.24–0.36`, `roughness: 0.06`, `clearcoat: 1`, `depthWrite: false`) paired with a bright thin torus meniscus ring at the liquid surface.
  - *Lab Bench:* Wooden tabletop (`#a89478`, width `8.8–9.4`, depth `3.4–3.5`) with front dark PVC edge trim (`#4a4035`) and 4 dark steel legs (`#334155`).

---

## 2. 60fps Physical Kinematics in `useFrame`

Never drive continuous 60fps 3D motion through React `setState`. Instead, read `use<Lab>Store.getState()` inside `useFrame((_, rawDelta) => { const dt = Math.min(rawDelta, 0.04); ... })`:

### Damped Spring Oscillator (Needles, Compasses, Tilting Beams)
```ts
const diff = targetAngle - stateRef.current.angle;
stateRef.current.vel += (diff * stiffness - stateRef.current.vel * damping) * dt;
stateRef.current.angle += stateRef.current.vel * dt;
groupRef.current.rotation.z = stateRef.current.angle;
```
- Typical values:
  - Analog meter needle: `stiffness = 48`, `damping = 8.5`
  - Magnetic compass needle: `stiffness = 36`, `damping = 5.2` (use shortest angular wrap `((diff + Math.PI) % (2 * Math.PI)) - Math.PI`)
  - Lever beam: `stiffness = 18`, `damping = 4.2` unlocked; `65 / 14` locked. Counter-rotate hanging weights (`plumbRef.current.rotation.z = -beamRotZ`) so hooks and masses stay strictly vertical under gravity!

### Dynamic `InstancedMesh` Rules
- Always pass `frustumCulled={false}` on `<instancedMesh>` so particles/droplets/paperclips are never culled when off-origin.
- Hide inactive instances by placing `dummy.position.set(0, -100, 0)` and `dummy.scale.setScalar(0.0001)`, then set `mesh.instanceMatrix.needsUpdate = true`.
- Dispose every procedural `TubeGeometry` and `CanvasTexture` inside `useEffect(() => () => resource.dispose(), [resource])`.

---

## 3. Framing, Label Spacing & Flexbox Layout Checklist

1. **`Overview` Camera Framing (`1440×900` viewport with `~400px` right sidebar):**
   - The 3D `<main>` canvas is `~1030×848` (`aspect ≈ 1.21`).
   - Place instruments across `x ∈ [-3.5, +3.2]` and pull the `overview` camera to `z ≈ 8.9–9.25, y ≈ 2.75–2.95, fov: 38–39` so leftmost and rightmost apparatus have comfortable margin and never clip against viewport or sidebar edges.
2. **3D `<Html>` Pill Labels:**
   - Use `distanceFactor={8.5}` (or `8.8`), `center`, `pointer-events-none select-none whitespace-nowrap`.
   - Stagger vertical/horizontal offsets of nearby labels (e.g., force vectors vs. vessel vs. scale labels) so pill bounding boxes do not collide.
3. **Split-Screen Flexbox Stability:**
   - Main split container: `<div className="flex min-h-0 min-w-0 flex-1 flex-col lg:flex-row">`
   - 3D `<main>`: `className="relative min-h-[340px] min-w-0 h-[52vh] flex-1 lg:h-full"`
   - Sidebar `<aside>`: `className="h-full w-full shrink-0 overflow-y-auto ... lg:w-[390px] xl:w-[410px]"`
   - Use `whitespace-nowrap` and `shrink-0` on compact header/pill buttons so labels never wrap awkwardly onto 3 lines.
