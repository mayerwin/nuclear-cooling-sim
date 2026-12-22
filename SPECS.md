# Specification

Everything asked for, in one place. Each item is numbered so it can be pointed
at. "Done" means it is implemented and verified in the running app, not that it
was attempted.

---

## 1. Purpose

| # | Requirement |
|---|---|
| 1.1 | Show someone who is worried about nuclear accidents **how safe modern passive cooling is** — by letting them watch it work, not by asserting it. |
| 1.2 | Show, just as clearly, **the cases where it is not enough**. Specifically: an earthquake that cracks the tank above the reactor; losing the containment; disabling the passive systems. |
| 1.3 | Understandable by a **14-year-old** and by an adult with no nuclear background. |
| 1.4 | **Museum quality.** It should be worth standing in front of. |
| 1.5 | Didactic above all. Every claim on screen has to be readable from the model, and every phrase has to mean something — "needed only for power" was not clear enough; "Pump — not safety kit" meant nothing. |
| 1.6 | Show **normal operation first**, then each failure step, clearly separated. |
| 1.7 | No fluff. Minimal verbosity. |
| 1.8 | Fact-check the design against reality rather than inventing plausible-looking machinery. |

## 2. How it must look

| # | Requirement |
|---|---|
| 2.1 | **Not SVG.** SVG is the wrong tool for this job. |
| 2.1b | When told to redo something, **redo it**. Do not keep half the old thing and bolt the new one on. |
| 2.2 | Use a **proper 2D isometric or 3D engine**, not hand-rolled drawing code. |
| 2.3 | Use **proven libraries and real assets**. Do not reinvent the wheel and do not hand-roll badly. |
| 2.4 | **Semi-realistic and satisfying to watch** — the RollerCoaster Tycoon / Factorio bar — while staying **schematic enough to be instantly understandable**. |
| 2.5 | Water must look like **real water**, not a coloured line. |
| 2.6 | Hot water may be drawn **reddish** even though real hot water is not red. That trade is accepted for legibility. |
| 2.7 | Fluid must visibly be **inside the pipes**, and must actually **flow**. |
| 2.8 | No pipe borders that block or interrupt the flow. |
| 2.9 | **Physics must be right.** Not a half-broken schematic: real continuity, real directions, real speeds. |
| 2.10 | Dimensional scale is not important. The **circuit**, meaning what is connected to what and what is moving, is what matters. |
| 2.11 | Liquid must **look like liquid**: a real refractive body that people are satisfied to watch flowing, produced by the 3-D engine rather than faked with a coloured stripe. |
| 2.12 | **Pipes must not be cut where they should not be cut.** The cutaway is a hole in the building's wall, not a saw through everything standing inside it. |
| 2.13 | Side by side, the two reactors must be **close enough to see both in full at once** on a desktop screen, with the side panels taken into account. |
| 2.14 | Keep the **isometric site view** with the landscape. Both views stay; the switcher chooses between them. |
| 2.15 | **Waterproof by construction.** Every pipe must end inside a vessel's water body through a welded nozzle collar, and every heat exchanger's chambers hold real drawn water. A pipe that stops at a surface is a defect wherever it appears. |
| 2.16 | The app is a **simulator, not an animation**: every drawn quantity (levels, colours, speeds, glows, leaks, floods) is read from the plant model each frame, so changing a model parameter changes the picture with no drawing code touched. |
| 2.17 | **Any pipe can be broken by clicking it**, and the break is physics: the kind of pipe maps to its physical consequence in the model (`plant.breakPipe`), and levels, temperatures and what the safety systems can still do all follow from the ordinary model step. The wound bleeds what the pipe carried, for as long as what fed it holds out. |
| 2.18 | In the side-by-side view the two stations stand at the **same camera depth** and draw the same size. |
| 2.19 | **Nothing opaque that does not earn it.** Every solid the eye cannot explain is a defect: no casings hiding the machine inside, no slabs carrying nothing, no decorative pipework running to nowhere. |
| 2.20 | **Flow is carried by advected tracers** along each pipe's own centreline at its own velocity, so a pipe added at any time (`unit.addPipe`) shows its flow with nothing else to set up. |
| 2.21 | The sea is **the sea**: one sheet running past both edges of the frame to the horizon, not a tank. Anything unlimited must look unlimited. |
| 2.22 | The view can be **moved as well as orbited**: WASD on a desktop, two fingers on a phone, and one button that puts it back. |
| 2.23 | Pipes that belong to one circuit run as **an adjacent pair**, not as separate rectangles round the building: two runs side by side read as out-and-back, two runs apart read as scaffolding. |
| 2.24 | The ambience is **calm**. A working station is not a threat and must not be scored like one. |
| 2.25 | **Every module URL carries a content hash** (`tools/stamp.mjs`), so a returning visitor cannot run last week's code against this week's page. `tools/check.mjs` fails if the stamp is stale. |
| 2.26 | **A big pipe never becomes a small one in mid air.** Where one line feeds many tubes there is a header or water box, drawn, that does the dividing, and the lines land square on its face. |
| 2.27 | **A change of state is shown where it happens**, with the right shape: boiling is vapour leaving a surface and filling the space above it up to the outlet, condensation is drops clinging to a cold tube, letting go and stretching as they fall into the water they make. Neither is bubbles with the sign flipped. |
| 2.28 | **The fewest parts that still explain it.** Two tubes that show a tube bank beat four that show the same thing. |
| 2.29 | **The page is sized from the visual viewport**, and the size is checked every frame. A phone's address bar moves without firing an event, and a canvas sized to a stale height is stretched by the browser to fit its box. |
| 2.30 | **The frame is cleared by something that cannot be reclaimed.** A clear that depends on blitting an offscreen bitmap is a clear the browser can drop under memory pressure, and then everything drawn above the ground smears. |
| 2.31 | **Touch is a first-class input.** One finger pans, two fingers pinch to zoom, and every control in the toolbar is reachable without knowing that a row scrolls sideways. |
| 2.32 | **The inside view works on a handset.** It is cheap enough to keep its WebGL context (no refraction, no bloom, no shadow maps, one device pixel per pixel), it recovers if it loses it, and both stations fit on a portrait screen. |
| 2.33 | **Colour never changes abruptly along a run.** One fluid at one temperature is one colour from the pipe into the vessel it lands in, and where it does change it changes as a gradient. A body of water and the line feeding it are the same material treatment, so the same water cannot read as two liquids. |
| 2.34 | **Every expensive graphics feature can be switched off on its own**, from a panel that shows the frame rate and the draw count while you do it. A device that cannot afford something must be able to say which thing. |
| 2.35 | **A pump stands between what it draws from and what it feeds.** Suction on the supply side, discharge toward the load; a line that leaves a pump and doubles back under the tank it came from reads as a pump delivering into the ground. |
| 2.36 | **Every machine's outlet is visible.** If steam leaves a turbine there is a throat you can see it fall down; a machine sitting flush on the thing it discharges into reads as sealed. |

## 3. The machinery that must be shown

| # | Requirement |
|---|---|
| 3.1 | The **pump must visibly move water**, and its impeller must turn **in the same direction the water is going**. |
| 3.2 | A **stopped pump must not look like a running one**. Natural circulation continues, but visibly far slower. |
| 3.3 | Show **what the boiler actually does**: reactor water on one side, a second circuit on the other, the two never mixing. |
| 3.4 | Show **how the reactor makes electricity**: steam in a pipe → **one simple turbine** → a generator → electricity. No large turbine hall; a single basic turbine is enough. |
| 3.5 | **Steam must be visualised inside its pipes** the same way water is. |
| 3.6 | Water must not appear in the upper tank for no visible reason. If the model refills it, the picture must show why. |
| 3.7 | Water must not leave the containment through the roof for no visible reason. If the model vents, the picture must show the route and say why. |
| 3.8 | After a meltdown the **containment itself must show damage**, not only the reactor. |
| 3.9 | The route the water takes inside the reactor, the fuel it covers, and the level against the top of the fuel must be visible and must agree with the model's own numbers. |

## 4. Sound

| # | Requirement |
|---|---|
| 4.1 | Sound effects for the **phases of each scenario**. |
| 4.2 | An **alarm** when a failure is detected on a reactor. |
| 4.3 | It should be **fun to watch**. |

## 5. Correctness

| # | Requirement |
|---|---|
| 5.1 | The picture may never contradict the model. Water level, temperature, flow, power, damage — all read from the simulation. |
| 5.2 | Fixed: water rose inside a reactor that had already melted down. |
| 5.3 | Deterministic rendering: a frozen frame is a still frame. |
| 5.4 | Every caption fits its box, on desktop and on a phone. |
| 5.5 | No console or page errors in any scenario, at any viewport. |

## 6. Process

| # | Requirement |
|---|---|
| 6.1 | Develop, commit and push only on `claude/nuclear-cooling-simulator-5x0cvm`. |
| 6.2 | No pull request unless asked for one. |
| 6.3 | Commit author `2272127+mayerwin@users.noreply.github.com`. |
| 6.4 | No model identifier in any committed artifact. |
| 6.5 | Replies: no hedging, no "to be honest", no excuses. Do the work. |
| 6.6 | No em dashes in the interface copy. Separate ideas another way. |

---

## Implementation

Rebuilt from nothing on 2026-12-22. One scene serves both the view from the air
and the view inside; both stations are always in it.

| Job | How | Why |
|---|---|---|
| Buildings and machines | Blender, `tools/blender`: solids joined and cut with booleans from one drawing in metres, `tools/world/layout.py` | Steel is all outsides minus all cavities, so every joint is open and nothing sticks through a wall. |
| Light | Cycles bakes in four layers: day, lamps, melt, fire | Real soft light at no cost while running, and each layer can still be switched by the model. |
| Everything that flows | One field per station on the cut plane, solved offline (`tools/world/fields.py`), drawn by `src/render/fluid.js` | Water turns corners, keeps continuity and cannot leak; any flow rate, any moment in time, at once. |
| The sea and the wave | Shallow water on the GPU, `src/render/sea.js` | It climbs the quay, goes round the buildings and drains by itself. |
| Smoke, steam, fire, blast | Mantaflow in Blender, rendered under two lights into picture sheets | Real shapes, lit by the scene. |
| The dome | Bullet rigid bodies in Blender, 118 pieces | The ruin stays where it fell. |
| The plant | `src/sim/model.js`, checked by `src/sim/test.mjs` | Heat, water, steam, melting and hydrogen over three days, against published accidents. |
| Time | The whole run is computed first, then played | The time line can be dragged and every run is repeatable. |

Requirements 2.3, 2.11 and 2.15 named the means of the first version (an engine's
refraction, welded nozzle collars). What they ask for is met by other means: see
the register, `docs/requirements.html`.
