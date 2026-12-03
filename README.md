# Conceptarium

> See the concepts you were told to imagine.

**Live site:** https://deepanshi-code.github.io/Conceptarium/ (free, no sign-up, works offline once opened)

[![Conceptarium: 58 interactive 3D models of engineering concepts](icons/og-image.png)](https://deepanshi-code.github.io/Conceptarium/)

Interactive 3D visualizations of engineering concepts that are hard to understand by imagination alone. Built for B.Tech and BCA students.

The landing page has a northern-lights hero with a 3D planet horizon, a "concept sky" where each subject is a constellation of clickable stars, and a searchable catalog of 3D-tilting cards. Inside each concept you can drag and click the 3D objects directly.

**Exam practice:** 34 concepts (beams, circuits, projectiles, gas laws, cells, scheduling, paging, pH, sorting, binary search, Hanoi, postfix evaluation, BST height, crystal density, unpaired electrons, Arrhenius, SHM, Fourier, gradient descent, gears, engines, stress and elongation, trusses, Venturi, transformers, three-phase power, PID, aliasing, cardiac output, ventilation, Michaelis–Menten, mitosis, meiosis, protein length) each have a **practice problem** with fresh numbers every time, an answer box (with a stated tolerance), a worked solution revealed one step at a time, and **Load into the model**, which sets the 3D model to the problem's values. Answers are computed by the same solvers that drive the models (`js/practice/problems.js`), and tests check them against independent calculations.

**Study by course:** concepts are mapped to common B.Tech / BCA course names (`js/courses.js`), shown on each concept and selectable on the home page. These are generic names, not a particular university's course codes; add your own there.

**Share and report:** the 🔗 button in each 3D view copies a link that reopens the concept with the same settings and the same practice problem (e.g. `#/circuits?t.layout=parallel&r.1=9&p=762211`), so a teacher can give a whole class one problem. Every concept ends with **"Spotted a mistake? Report it"**, which opens a pre-filled GitHub issue containing that link.

**Fast and robust:** each concept's code is downloaded only when it is opened (the home page loads none of them). If a device can't run WebGL, or a concept fails to load or crashes, a clear message with a report link replaces the blank page.

**Built-in help for students:** every concept ends with a two-question "Check yourself" quiz that explains each answer; the home page tracks what you have explored and mastered (stored only in your browser); <kbd>Ctrl K</kbd> or <kbd>/</kbd> opens quick search; each 3D view has Reset view (<kbd>R</kbd>), Fullscreen (<kbd>F</kbd>) and Screenshot buttons; <kbd>←</kbd> <kbd>→</kbd> move between concepts.

**Welcome and guided tour:** opening the site on the home page plays a short intro (a cursive "hello" drawn in one stroke over a starry sky, then "Welcome to Conceptarium"). From there students can take a 10-step guided tour that dims the page and spotlights the real controls one at a time: search, the concept sky, filters, a concept card, Ask, then a live 3D model, its toolbar and the Explore / Practice / Quiz tabs (`js/welcome.js`, `js/tour.js`). Both are skippable (Esc), and respect reduced-motion settings.

**Install and offline:** Conceptarium is installable as an app (an "Install app" button appears in browsers that support it). A service worker (`sw.js`) saves the site as you use it: network first when online, the saved copy offline, so concepts you have opened keep working without internet.

**Predict, then check:** on 14 concepts (beams, gear trains, projectile, pendulum, fluid flow, DC circuits, transformer, sampling, gas laws, acids and bases, CPU scheduling, paging, binary search, Tower of Hanoi) the Explore tab opens with a question to answer *before* touching the model, e.g. "three equal resistors go from series to parallel: the current becomes…?" or Belady's anomaly in FIFO paging. The student commits to a guess, the model is set up and the change is animated, then the card explains the result. Guessing first (predict–observe–explain) is one of the best-supported ways to make a concept stick. Every answer is re-derived from the same solvers in `tests/predict.test.mjs` (`js/predict.js`, `js/predict-data.js`).

**Ask:** the ✦ Ask button answers questions like "how to find max BMD" or "what is aliasing" from Conceptarium's own material: each concept's big idea, its how-to steps, the quiz explanations and a worked practice example. It is a small search engine (BM25 ranking, `js/ask/engine.js`), not an AI: it runs in the browser, works offline, costs nothing, and says plainly when a topic isn't covered (with a link to suggest it).

**One clear layout for every concept:** the 3D model on the left; on the right, the title and a one-line idea (with where you meet it in real life), then three numbered tabs: **1 Explore** (how-to steps, the model's controls and results), **2 Practice** (a numerical problem) and **3 Quiz**. The longer explanation is folded under "Explain more". The 3D view itself is left uncovered, with labelled Reset view / Full screen / Save image / Share buttons.

| Visualization | Subject | What you can do |
|---|---|---|
| **Orthographic Projection** | Engineering Drawing | Place an object in the glass box. Front, top and side views are computed from its edges (feature + silhouette), with hidden lines found by ray-casting. Then unfold the planes into a 1st-angle or 3rd-angle drawing sheet, or switch to a true isometric view. |
| **Development of Surfaces** | Engineering Drawing | Unfold prisms, cylinders, pyramids and cones into their flat sheet-metal patterns. Faces are hinged in a chain, and the fold direction is chosen numerically so the solid closes. Shows the sector angle θ = 360°·r/L and true lengths. |
| **Sections of Solids** | Engineering Drawing | Drag a cutting plane through a cone, cylinder, pyramid or hex prism. The cut face is hatched, the top piece lifts off, and the true shape is drawn face-on. Cone shortcuts walk through circle, ellipse, parabola and hyperbola. |
| **Beams: SFD, BMD & Deflection** | Mechanics | Simply supported or cantilever beams with point loads and UDLs. The beam bends (exaggerated), with the shear force and bending moment diagrams standing behind it and a marker where V = 0 and M peaks. |
| **Fourier Series** | Mathematics | Epicycles with time running into the screen: each term traces a helix, and the wave is the helix's shadow on a wall. Square, sawtooth and triangle waves, with the Gibbs overshoot visible. |
| **Matrix & Eigenvectors** | Engineering Mathematics (Linear Algebra) | Edit a 3×3 matrix, watch space deform from I → A, and see eigenvectors stay on their span. Shows determinant as volume, defective matrices, and complex eigenvalues. |
| **3D Transformations** | Computer Graphics | Build the 4×4 model matrix from T, R, S, change the multiplication order, step through each operation, and compare perspective and orthographic projection matrices. |
| **Gradient Descent** | Machine Learning (Optimization) | Race gradient descent, Momentum and Adam on four loss surfaces: a convex bowl, an ill-conditioned valley, a saddle point and Himmelblau's four minima. Tune the learning rate (see the lr < 2/L stability limit), click to choose a start point, and compare 3D and contour views. |
| **Data Structures** | Data Structures & Algorithms | Six tabs, each animated step by step with an explanation per step. **Linked list vs array** on a floor that represents memory addresses (contiguous vs scattered; singly, doubly and circular). **BST/AVL** with animated LL/RR/LR/RL rotations, balance factors, subtree-height bars, and a plain BST behind for comparison. **Heap** shown as tree and array at once. **B+ tree** with leaf and internal splits, search, and range scans along the leaf chain. **Graphs**: BFS, DFS and Dijkstra, where nodes rise to their distance from the start and the queue / stack / priority queue appears as a live row. **Hashing**: separate chaining (chains as towers), linear and quadratic probing (probe arcs, tombstones), and resize & rehash, with measured vs theoretical probe counts. |
| **Sorting Race** | Data Structures & Algorithms | Bubble, insertion, selection, merge and quick sort race on the same bars, one step per tick, with a scoreboard. Try nearly-sorted input: insertion sort wins. |
| **CPU Scheduling** | Operating Systems | FCFS, SJF, SRTF, Round Robin and Priority as a 3D Gantt chart. Waiting time is drawn as red glass blocks, and a table compares every scheduler on the same (editable) processes. |
| **Electric Field & Potential** | Physics | Potential is height: + charges are hills, − charges are wells. Drag charges, watch field lines run downhill, and drop a test charge to see it roll along one. |
| **Wave Interference** | Physics | Two sources on water make loud and calm stripes. Drag the sources and a probe; the panel shows the path difference in wavelengths. |
| **Projectile Motion** | Physics | Aim a cannon by dragging its barrel, try to hit a draggable target, and compare arcs on Earth, the Moon, Mars and Jupiter. Live arrows show vₓ staying constant while v_y shrinks, flips and grows. Optional cliff height and air drag. |
| **Logic Gates & Circuits** | Digital Electronics | Click input switches; wires carrying a 1 glow and send pulses to the next gate. Three groups: gates (AND, OR, NOT, NAND, NOR, XOR, XNOR); arithmetic (half/full adder, half/full subtractor, 2-bit multiplier, 1-bit comparator); data routing (2:1 and 4:1 MUX, 1:4 DEMUX, 2:4 decoder, 4:2 priority encoder). Each has a clickable truth table and a one-line explanation of the current inputs. |
| **Flip-Flops, Registers & Counters** | Digital Electronics | D, T, JK and SR flip-flops, a 4-bit parallel-load register, a 4-bit shift register (bits visibly hop right) and a 4-bit up/down counter. Press Clock (or Space, or Auto clock) and watch Q and a live timing diagram. |
| **Tower of Hanoi & Recursion** | Data Structures & Algorithms | Solve it yourself by clicking pegs (illegal moves are explained), or watch the recursive solution with its live call stack. |
| **Stack & Queue** | Data Structures & Algorithms | Push plates into a tube (LIFO) or roll boxes along a conveyor (FIFO); click a middle item to see why it can't leave. A third mode checks balanced brackets with a stack. |
| **Packet Journey** | Computer Networks | A message goes laptop → router → server. Headers join the front on the way down (encapsulation); the router opens it only to the IP header; the receiver unwraps it. TCP/IP or OSI 7. |
| **Binary Search** | Data Structures & Algorithms | A guessing game with sorted, closed boxes: each wrong guess sinks the half that can't hold the target. Then watch binary and linear search on the same boxes. |
| **Simple Harmonic Motion** | Physics | Spring and pendulum with a live x(t) trace and the reference circle that explains SHM. Drag the mass to release it; large pendulum swings visibly fall behind the ideal sine. |
| **Perceptron** | Machine Learning | A tilted score sheet whose floor crossing is the decision line. Train step by step, add points by clicking, and see XOR never converge. |
| **Page Replacement** | Operating Systems | FIFO, LRU and Optimal on an editable request string, with hits and faults as a 3D grid, a comparison table and Belady's anomaly. |
| **Gear Trains** | Mechanics | Simple and compound trains whose teeth really interlock; speed ratio, direction, torque, and what an idler does. |
| **Four-Stroke Engine** | Mechanics | A slider-crank engine with valves, spark and gas colours for intake, compression, power and exhaust, plus piston height vs a pure cosine. |
| **Atomic Orbitals** | Chemistry | Electron configuration for Z = 1 to 36 (Aufbau, Hund's rule, the Cr and Cu exceptions) as orbital boxes, and the 3D shapes of s, p and d orbitals coloured by phase. |
| **Molecular Shapes (VSEPR)** | Chemistry | 14 molecules from BeCl₂ to XeF₄ with lone-pair lobes, measured bond angles, shape names and hybridisation. |
| **Crystal Lattices** | Chemistry | SC, BCC and FCC unit cells; cut atoms to the cell to see the ⅛ and ½ shares, count neighbours, compare packing (52 / 68 / 74%). |
| **DNA to Protein** | Biology | Double helix with A–T / G–C pairs, transcription to mRNA, a ribosome translating codons, and random point mutations labelled silent, missense or nonsense. |
| **Inside a Cell** | Biology | Animal and plant cells in 3D with clickable organelles (job + everyday comparison), a cut-away view and a "find the organelle" game. |
| **Periodic Trends** | Chemistry | A 3D periodic table (H to Kr) with bar height = covalent radius, electronegativity or ionisation energy; click for values, colour by family. |
| **Chemical Bonding** | Chemistry | Electron transfer (NaCl, MgO, KF) and sharing (H₂, Cl₂, O₂, N₂, HCl, HF, CO) with ΔEN on a non-polar / polar / ionic scale and δ+ / δ− labels. |
| **Gas Laws** | Chemistry | Particles in a piston box; hold T, P or V to see Boyle's, Charles's and Gay-Lussac's laws, with a live P–V isotherm. |
| **Galvanic Cell** | Chemistry | Any two of Mg, Zn, Fe, Ni, Pb, Cu, Ag: anode and cathode, electron flow, salt-bridge ions, E°cell and the Nernst equation. |
| **Heart & Blood Flow** | Biology | Double circulation with blood cells that turn red in the lungs and blue in the body, beating chambers, valves, and "follow one blood cell". |
| **Mitosis** | Biology | A scrubbable timeline through all six stages with chromosomes, spindle, nuclear envelope and counts per cell. |
| **DNA Replication** | Biology | Helicase opens the fork; leading strand continuous, lagging strand in Okazaki fragments; ends with two half-old, half-new molecules. |
| **Nerve Impulse** | Biology | An action potential travels down an axon (saltatory with myelin), Na⁺ in / K⁺ out, all-or-none threshold, live membrane-potential graph. |
| **Photosynthesis** | Biology | A leaf with CO₂ in, O₂ out and glucose building up; light, CO₂ and temperature sliders, the limiting factor, and rate vs light. |
| **Breathing & Gas Exchange** | Biology | Diaphragm, ribs and lungs breathing in time with pressure and air flow, plus an alveolus where O₂ and CO₂ diffuse. |
| **Meiosis** | Biology | Crossing over, homologs splitting in meiosis I, sisters in meiosis II: one 2n = 4 cell becomes four n = 2 cells, with a mitosis comparison. |
| **Enzymes** | Biology | Amylase, pepsin and trypsin turning substrate into products; rate against substrate (Michaelis–Menten), temperature and pH, with denaturing. |
| **Reaction Rates** | Chemistry | Colliding particles that react above Ea, a Maxwell–Boltzmann curve with the reacting share shaded, an energy profile, and a catalyst. |
| **Acids, Bases & pH** | Chemistry | Strong vs weak acids and bases with universal-indicator colours and a pH meter, plus an HCl–NaOH titration with phenolphthalein and the live curve. |
| **DC Circuits** | Electrical | Series, parallel and mixed resistors as a 3D voltage landscape (height = potential), current dots, and a table checking Ohm's and Kirchhoff's laws. |
| **Induction & Transformers** | Electrical | A magnet swinging through a coil drives a meter needle and an emf trace (Faraday, Lenz); a transformer with turns sliders, circulating core flux and Vp / Vs waves. |
| **Three-Phase & Motors** | Electrical | Three coils 120° apart, each phase's field arrow, the constant-strength rotating resultant, a squirrel-cage rotor with slip, and what happens when phases drop out. |
| **PID Control** | Electrical / control | A drone climbing to a draggable target under P, PI, PD or PID control, with gusts, a live response graph, overshoot, settling time and steady-state error. |
| **Truss Bridge** | Civil | A Pratt truss solved by the method of joints; members coloured and sized by tension or compression as you drag a truck along the deck. |
| **Fluid Flow: Venturi** | Civil / mechanical | Continuity and Bernoulli in a Venturi tube, with particles that speed up in the throat and manometer columns showing the pressure drop. |
| **Stress–Strain (Tensile Test)** | Mechanical | A specimen pulled to fracture (with necking) while the curve is drawn; steel, aluminium, copper and cast iron with E, yield, UTS and toughness. |
| **Sampling & Aliasing** | Electronics & communication | A wheel filmed at fs and a sampled sine: aliasing, the Nyquist rate, frozen and backwards wheels. |
| **PN Junction Diode** | Electronics & communication | Holes, electrons and the depletion region under forward and reverse bias, with the Shockley I–V curve. |

## Run locally

ES modules need a local server (opening `index.html` directly won't work):

```bash
python serve.py
```

Then open http://localhost:5173 (the default port; `python serve.py 5175` picks another). `serve.py` is Python's built-in server plus "don't cache" headers, so a normal refresh always shows your latest edits.

## Tests

GitHub Actions (`.github/workflows/test.yml`) runs a syntax check of every module and the full test suite on every push and pull request.

The eigen-solver (`js/linalg.js`), the optimizers (`js/optim.js`), the data structures (`js/ds/*.js`), the beam solver (`js/mech/beam.js`), the Fourier series (`js/maths/fourier.js`), the sorts, the CPU schedulers and the field solver have no dependencies and are unit-tested with Node's built-in test runner:

```bash
npm test
```

## Project structure

```
Entry
  index.html             page shell, meta tags, Three.js import map (CDN, no build step)
  css/style.css          all styles (dark aurora theme)
  js/boot.js             starts the welcome intro before the rest of the app has loaded
  js/main.js             hash router (ROUTES), concept layout, breadcrumbs, next / previous

App shell
  js/home.js             landing page: hero, concept sky, searchable catalog
  js/welcome.js          "hello" intro and welcome screen
  js/tour.js             10-step guided tour
  js/ask.js              Ask panel; js/ask/engine.js is its BM25 search engine
  js/palette.js          Ctrl K quick search
  js/toolbar.js          reset view, full screen, save image, share
  js/coach.js            "Start here" card

Install and offline
  sw.js                  service worker (network first, saved copy offline)
  manifest.webmanifest   app name, colours and icons; icons/ holds them and the link-preview image

Shared helpers
  js/stage.js            renderer, cameras, orbit controls, labels, frame-rate guard
  js/sky.js              3D skies: aurora + planet horizon, clickable constellations
  js/interact.js         drag / click helper for 3D scenes
  js/ui.js               DOM helpers (matrix inputs and display)
  js/motion.js           reduced-motion preference
  js/format.js           number formatting for students (6.4 × 10⁻²³, real minus signs)
  js/linalg.js           3×3 determinant, cubic solver, eigenvalues / eigenspaces
  js/optim.js            loss surfaces (analytic gradients) + GD / Momentum / Adam

Progress and sharing
  js/progress.js         explored / mastered progress (localStorage)
  js/courses.js          concept → course mapping
  js/share.js            shareable links (settings + practice seed), report-a-mistake links

Content
  js/catalog.js          every concept: subject, blurb, "Start here" steps (drives home, search, navigation)
  js/quiz.js             "Check yourself" questions for every concept
  js/practice.js         practice tab: answer checking, worked steps, load into model
  js/practice/problems.js, more.js   problem generators; paths.js lists which concepts have one

Views
  js/views/*.js          one view per concept (54 files); each exports a mount function
  js/views/ds/*.js       one file per Data Structures tab; js/ds/renderer.js animates their frames

Solvers (pure logic, no DOM, unit-tested)
  js/algo/               Tower of Hanoi, binary / linear search, sorting steps
  js/bio/                DNA and translation, heart, cell cycle, replication, neuron, photosynthesis / breathing / enzymes
  js/chem/               orbitals, VSEPR, crystals, periodic data, bonding, gas laws, cells, kinetics, acids and bases
  js/civil/              truss (method of joints), Venturi flow
  js/digital/            logic gates and circuits, flip-flops / registers / counters
  js/ds/                 AVL, heap, B+ tree, memory layout, graphs, hashing, brackets
  js/ece/                aliasing, diode, depletion width
  js/elec/               resistor networks, induction / transformer / three-phase, PID
  js/maths/              Fourier series
  js/mech/               beams, gears, slider-crank, stress–strain
  js/ml/                 perceptron
  js/net/                packet encapsulation
  js/os/                 CPU scheduling, page replacement
  js/phys/               electric field, projectile (RK2 drag), SHM

Tooling
  tests/*.test.mjs       Node unit tests (npm test runs them all)
  serve.py               dev server with no-cache headers
  promo/                 trailer tooling: record-trailer.mjs, make-trailer.py, add-voice.py (the video is not committed)
```

## Design decisions

- **Design language:** a northern-lights theme (black-blue night sky, violet → cyan aurora accents) with monospace tags. The landing page takes cues from feedplane.com: blur-in headline, glass search bar, flickering grid, and a 3D planet horizon (a fresnel-rim shader) that rises on scroll.
- **Direct interaction** (`js/interact.js`): pressing on a pickable object takes the gesture from the orbit camera (capture-phase listener), so you drag loads, vector tips and planes and click nodes, while empty space still orbits.
- **Hidden lines are computed, not hand-drawn.** For each view, the edges drawn are sharp feature edges plus silhouette edges (where the faces on either side point towards and away from the viewer). Each edge is sampled, and a ray towards the observer decides whether each piece is visible or hidden.
- **Beam results are tested against textbook formulas** (PL/4, PL³/48EI, wL²/8, 5wL⁴/384EI, PL³/3EI, wL⁴/8EI).
- **Smooth on modest laptops:** a stage stops rendering when it is scrolled off-screen or the tab is hidden, frame time is clamped after pauses, and the resolution steps down if the frame rate stays under 40 fps.
- **CPU scheduling results are tested against textbook examples** (FCFS convoy average wait 17, SJF 3, SRTF 6.5, Round Robin q = 4).
- **Plain ES modules and Three.js from a CDN, with no bundler.** It's easy to read, and it deploys to GitHub Pages as-is.
- **The eigen animation is (1 − t)·I + t·A.** Eigenvectors of A stay eigenvectors of every blend, so they stay on their line for the whole animation. Trade-off: for rotations, the blend shrinks the shape mid-way. The UI says so.
- **Eigenvalues come from the characteristic cubic** (closed form), and eigenvectors from the null space of A − λI via cross products. Repeated eigenvalues are classified by eigenspace dimension (line, plane or all of space).
- **Data-structure logic is pure and returns frames.** Each operation returns snapshots plus a message per step. The renderer matches nodes by id and tweens them, so a rotation or a swap animates without any per-structure animation code. Tests check invariants (AVL balance, heap order, B+ fill and equal leaf depth, sorted leaf chain), check BFS/Dijkstra against Floyd–Warshall, and check every hashing strategy against a `Set`.
- **Gradients are analytic, not numerical**, and tests check them against finite differences. Contour lines use marching triangles (each grid cell split in two), which avoids the ambiguous cases of marching squares.

## Roadmap

- [x] Engineering Drawing: sections of solids (cutting plane + hatching)
- [ ] Engineering Drawing: projections of points and lines
- [x] CS: CPU scheduling, sorting algorithms
- [x] CS: OSI layers / packet routing, logic gates, stack & queue, recursion
- [x] Physics: electric field lines, wave interference
- [x] Physics: projectile motion
- [ ] Physics: magnetic fields
- [ ] Graphs: directed graphs, topological sort, MST (Prim/Kruskal)
- [ ] B+ tree deletion (borrow/merge)
- [ ] Guided "challenge" mode (e.g. "find a matrix with det = 0 that isn't the zero matrix")
- [ ] Evaluate with real students: a short concept quiz before and after use

## License

The code is released under the [MIT License](LICENSE). Three.js is also MIT-licensed; it is loaded from the jsDelivr CDN and is not part of this repository.
