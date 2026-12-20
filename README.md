# Laboratori 3D Fizika

Interactive 3D Physics Laboratory web application built with **React**, **TypeScript**, **Three.js** (`@react-three/fiber` & `@react-three/drei`), **Zustand**, and **Tailwind CSS**.

## Included 3D Experiments

1. **Mikroskopi Analog (3D)** — Modern ergonomic binocular compound microscope with swappable eyepieces (`5×`, `10×`, `16×`), 4-objective revolving nosepiece (`4×`, `10×`, `40×`, `100×`), coaxial coarse/fine focus knobs, X-Y mechanical stage, **Abbe condenser with working Iris diaphragm lever**, Explode Mode, and a circular **Eyepiece Optical Viewport** (`Parameci`, `Qepë`, `Gjak`, `Diatome`, `? Mostra X`) with optical pointer needle, calibrated ocular micrometer, depth-of-field & FOV plots, and 6 guided tasks.
2. **Mikroskopi Digjital (3D)** — Interactive benchtop digital microscope with CMOS camera head, revolving 4-objective turret (`4×`, `10×`, `40×`, `100×`), coaxial X-Y mechanical stage, variable LED trans-illuminator, Explode Mode, and a live 10-inch tilted LCD monitor rendering real-time specimen micrographs (`Qepë`, `Gjak`, `Gjethe`, `CPU`, `? Mostra X`), dynamic focus blur, reticle & calibrated scale bar, `Auto-Fokus`, sharpness & FOV(M) 2D plots, and 6 guided tasks.
2. **Mikroskopi prej bronzi (3D)** — Interactive vintage brass optical microscope showcase with turret-safe focus limit, coarse-focus wheel animation, rebuilt sub-stage illumination, and Explode Mode.
3. **Ligji i Hukut dhe Susta Elastike (Klasa 6)** — Interactive 3D Hooke's Law & elasticity bench with cast-iron retort stand, mirror-backed `0–36 cm` millimeter ruler with `Δx = 0` cursor at $L_0 = 12\text{ cm}$, swappable 3D helical springs (`Bronz`, `Çelik`, `Krom`, `2 Susta paralele`, `? Susta X`), real-time 60fps harmonic oscillation (`Tërhiq & Lësho`), digital elasticity analyzer, $F(\Delta x)$ and $L(F)$ plots, and guided tasks.
4. **Ligji i Arkimedit dhe Pluskimi (Klasa 6)** — Interactive 3D buoyancy & hydrostatics bench with tubular spring dynamometer (`0–25 N`), borosilicate Eureka overflow vessel, animated displaced-liquid spout stream, graduated `0–300 mL` beaker on a digital electronic precision scale, 6 test materials (`Dru`, `Akull`, `Alumin`, `Hekur`, `Bakër`, `? Trupi X`), 4 liquids (`Alkool`, `Vaj`, `Ujë`, `Ujë deti`), free-floating/sinking mode, $F_A(V)$ and $F_A(\rho)$ plots, and guided tasks.
5. **Lozi dhe Ekuilibri (Klasa 6)** — Interactive 3D lever mechanics bench with cast-iron fulcrum stand & protractor, mechanical beam lock, `100 cm` calibrated meter bar with spirit bubble level, hanging slotted brass masses & `? Pakoja X`, digital torque analyzer, $F_2(d_2)$ and $M_2(M_1)$ plots, and guided tasks.
6. **Elektromagneti (Klasa 6)** — Interactive 3D electromagnet bench with swappable cores (`Ajër`, `Alumin`, `Hekur i butë`, `Çelik`, `? Bërthama X`), dynamic copper coil turns ($N$), DC benchtop power supply, polarity reversal, 3D magnetic dipole field lines, brass compass, sloped moving-coil/digital ammeter, digital Hall-probe teslameter, physics-driven steel paperclips, $B(I)$ and $B(N)$ plots, and guided tasks.
7. **Efekti fotoelektrik** — Interactive 3D photoelectric effect bench with monochromator lamp, vacuum phototube, 7 cathode materials (`Cs`, `Na`, `Ca`, `Zn`, `Cu`, `Pt`, `? Metali X`), animated photon and electron streams, stopping potential & Planck's constant $U_0(f)$ linear regression, $I(U)$ characteristic plots, and guided tasks.

## Getting Started

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
```
