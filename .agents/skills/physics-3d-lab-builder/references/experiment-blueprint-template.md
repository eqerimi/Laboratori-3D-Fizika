# Physics Experiment Blueprint Template

Use this 7-section structure whenever proposing or planning a new interactive 3D physics experiment. Match the user's requested language (e.g., Albanian `sq` or English) and grade level.

---

## Required 7-Section Proposal Format

### 1. Title & Core Physics Principle
- **Title:** Engaging, question-driven or phenomenon-driven title.
- **Core Principle (1–2 sentences):** State the exact physical law and causal relationship students will discover.

### 2. 3D Laboratory Apparatus & Live Visual Feedback
Describe every physical instrument on the wooden lab bench and what visually responds at `60 fps`:
- **Primary Apparatus:** Retort stands, bossheads, beams, coils, optical rails, springs, or glass vessels (e.g., Eureka overflow tank, vacuum tube, Petri dish).
- **Measuring Instruments:** Sloped analog/digital meters, tubular spring dynamometers, benchtop DC supplies, digital scales, protractors, spirit bubble levels, or compasses.
- ** Spare Specimen Rack:** Wooden/metal organizer tray on the bench holding unused weights, cores, or material blocks so the lab feels tangible.
- **Real-Time Motion & Overlays:** Specify what stretches, tilts, pours, oscillates, floats/sinks, or glows, plus toggleable 3D vectors (forces $\vec{F}$, arms $d$, field loops $\vec{B}$, or rays).

### 3. Controls (Independent Variables)
List each control with realistic min/max bounds, step sizes, units, and quick-step buttons:
- Material / medium selector (4–7 choices + 1 **Mystery `? X`** specimen).
- 2–3 continuous numeric parameters (sliders + fine adjustment buttons).
- **1 Physical Mode Switch:** e.g., `Lock / Release Beam`, `Suspend / Free-Release in Liquid`, `Reverse Polarity (+ / −)`, or `Close / Open Switch`.
- View toggles: `Labels`, `3D Vectors / Field Lines`, `Show Calculations`.

### 4. Measurements (Dependent Variables) & Governing Equations
- Define all computed outputs with units.
- Match mathematical complexity to the grade level:
  - **Middle School (Grades 6–8):** Clean direct/inverse proportionalities and integer-friendly constants (e.g., $g = 10\text{ N/kg}$ so $100\text{ g} = 1,00\text{ N}$; $M_1 = M_2$; $F_A = \rho V g$; $B = k N I$).
  - **High School / University:** Standard SI constants ($h, c, e, m_e, g = 9.81\text{ m/s}^2$) and linear regression extraction.

### 5. Two 2D Plots Students Record
Define two complementary graphs plotted on HTML5 `<canvas>`:
- **Plot 1:** Primary functional curve (e.g., $I(U)$, $B(I)$, $F_2(d_2)$, $F_A(V)$) with a faint dashed theoretical curve and live operating marker.
- **Plot 2:** Law-verification or parameter-comparison plot (e.g., $U_0(f)$ linear fit, $B(N)$, $M_2(M_1)$ identity line, $F_A(\rho)$).

### 6. Progressive Guided Tasks (6–7 Tasks)
Design auto-checked tasks that walk the student through the scientific method:
1. **Observe the phenomenon:** Trigger a clear baseline effect.
2. **Test independence or extreme case:** Compare materials or find a threshold/equilibrium.
3. **Use the physical mode switch:** Flip polarity, lock/predict/release, or test floating vs. sinking.
4. **Collect dataset 1:** Record $\ge 4$ points on Plot 1.
5. **Collect dataset 2 / high advantage:** Record $\ge 3$ points across another variable or achieve a target ratio.
6. **Solve the Mystery `? X` Challenge:** Measure `? X` using the lab instruments, calculate its hidden physical property, and submit via numeric input + `Check` button (`±4%` tolerance).

### 7. Common Student Misconception Addressed
State the specific intuitive misconception students hold (e.g., *"all metals are magnetic"*, *"heavier side always wins regardless of lever arm"*, *"buoyant force depends on a submerged metal's weight rather than its volume"*) and explain how a concrete step in the lab disproves it visually.
