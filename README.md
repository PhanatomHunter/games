# ANI DRIVE — Race Navigation + Competitive AI 1.6.0

A local expansion of **Dust Ridge** by freeboxwork, based on commit `4c76ed039bd89cdf3cc89377698092677b98bc27`.
Original project: https://github.com/freeboxwork/dust-ridge

## Play

Open **ANI-DRIVE.html** directly in desktop Chrome or Edge for the full offline game. It contains the engine, artwork, music and code; it is not an online launcher.

For the lower-overhead server build, extract the full project and run from its folder:

```sh
python -m http.server 8505 --bind 0.0.0.0 --directory game
```

Visit `http://localhost:8505`. On a phone on the same Wi-Fi, use the computer's LAN address instead of localhost. WebGL 2 and hardware acceleration are required. The server build avoids the single file's base64-loading overhead and is preferable for phones.

## New in 1.6.0 — race navigation and competitive pace

### Race map and directions

**Press Tab or tap the minimap** during a race. Both the driving minimap and full map now use the race course rather than unrelated expedition checkpoint markers:

- Collider-planned route corridors for AI/championship courses, with directional chevrons; solo trials show direct gate links.
- Current lap / total laps, gate within lap / gates per lap, overall gate count, finishing gate marked **F**, race name, position and field size, remaining event time and distance to the next gate.
- Gold current corridor/next gate, pale later course, completed segments, player heading and color-coded rival arrows. Full map includes rival names, with label separation near clusters.
- Car-up minimap and north-up full map, with directions corrected for the original coordinate convention (**east is negative world X**). Course guidance aims along the current corridor, not simply through scenery toward a distant gate.
- A persistent wrong-way warning after 1.2 seconds of moving away from the course. Backing toward the course is not falsely treated as wrong-way.
- Correct lap numbering on repeated/two-lap and reverse layouts. Future duplicate laps are not painted over the current lap.
- Full-map opening pauses race time and rival movement, as before; the card explicitly says so. Driving HUD, standings, wallet and toasts no longer cover the full map. Zoom is available; custom free-roam waypoint selection is disabled only during an active race.
- Exiting/aborting returns the original expedition map, flags, pins and waypoint behavior. Local saves and existing ownership remain unchanged.

### Faster, more competitive rivals

Pace is deliberately raised while retaining 1.5's smooth controls, suspension, obstacle forecast and swept collision-grid checks:

| Mode | Previous event pace factor | New factor |
|---|---:|---:|
| Cruise | 0.82 | 0.95 |
| Club | 1.00 | 1.20 |
| Pro | 1.13 | 1.45 |

The red **REDLINE / Veloce** rival has the fastest fixed-pace personality (1.02), Nomad uses 1.00 and Scout 0.94. These multiply the selected event/difficulty pace. They do not change based on player position or speed; there is no catch-up rubber-banding. Difficulty selection persists and applies at the next event start.

Passing now stays committed until the rival is safely clear, including when the slower car momentarily leaves the narrow forward leader cone. The pass target is anchored ahead of that rival rather than adding another sideways step from the AI's already-offset current position. Dynamic passing-room and crossing-conflict checks remain active.

Across the same 12 real-terrain Club events, **34/34 rivals finish within event limits**, with average finish time dropping from **149.14 s to 131.51 s (11.82% quicker)**. Every event's average improves. Every-tick sampled-cell checks report zero blocked-cell entries. Higher pace still has a cost: reverse/replan recovery maneuvers rise from 5 to 14, and emergency stops remain. This is not perfect avoidance or human-level intelligence. Raw results: `competitive-baseline-v1.5.json`, `competitive-results-v1.6.json`, `competitive-comparison.json`. All 12 courses also pass Cruise/Pro finish/safety regressions.

### Better red Veloce finish

The **358,346-triangle full model is retained**. Lacquer-red paint is deeper and less chalky; metallic rims/trim and dark carbon accents have distinct material responses, while tires remain matte. The alternate gold paint is retained. Palette material adjustments are computed once per material, not at frame rate. This does not change the original expedition truck's renderer, physics or material textures, and does not replace the authored model with primitives.

The rivals are deterministic, local planning/steering agents. This update does not add a remote language model, neural-network training or online learning.

## Retained from 1.5.0 — smoother rivals

This update addresses the difference between smooth player movement and visibly stepped rival bodies:

- **Full-pose render interpolation:** height, pitch, roll and all four suspension offsets now interpolate every rendered frame, along with position, heading, wheels and steering. Body pose no longer jumps only at the 20-Hz decision rate.
- **Continuous terrain following:** bilinear height sampling replaces nearest-two-metre-step body sampling. A critically damped moving-ground suspension spring avoids persistent uphill tracking lag. Independent wheel articulation, restrained braking pitch and cornering lean make the cars respond to the road.
- **Progressive controls:** bounded steering slew, yaw acceleration and normal throttle/braking acceleration changes replace abrupt target changes. Physical collisions can still demand an immediate stop; emergency safety overrides smoothness.
- **Earlier corner transitions:** a verified exit-arc target and speed preview across checkpoint boundaries reduce last-moment turns. A candidate arc is not used if its corridor crosses blocked cells.
- **Curved obstacle prediction:** braking forecasts the current turning trajectory over a speed-dependent reaction/stopping horizon, rather than checking only a ray aimed at the destination. Actual movement uses four short collision-grid sweeps per AI tick. A blocked sweep triggers a rate-limited local A* replan, with slow recovery as a fallback.
- **No finish-line freeze:** finished rivals coast/brake to rest instead of losing all speed in one tick. Guided recovery also uses progressive steering and swept movement, without snapping onto route waypoints.

Original player physics, detailed models, theme, world graphics and save keys remain unchanged. Rivals remain lightweight, non-contact arcade vehicles—not independent instances of the player's native tire/engine/body solver. The aim is smoother-looking, more controlled motion, not a claim of physically identical simulation.

### Historical 1.5 motion evidence versus 1.4

The same 12 real-terrain Club events were simulated at 20 Hz, with 34 rivals finishing in each version. Startup's first second and finish discontinuities are excluded from the following control/pose measurements:

| Measurement | 1.4 | 1.5 |
|---|---:|---:|
| Largest steering change per tick | 1.100 rad | 0.095 rad |
| Pitch change per tick, 95th percentile | 0.2175 rad | 0.0241 rad |
| Roll change per tick, 95th percentile | 0.3304 rad | 0.0162 rad |
| Largest yaw acceleration | 84.0 rad/s² | 14.0 rad/s² |
| Average absolute speed jerk | 37.31 m/s³ | 8.43 m/s³ |

Pitch/roll jumps fall about **89% / 95%** at the 95th percentile. This update prioritizes smoothness: average finish time is **149.14 s**, compared with 146.63 s in 1.4. Both runs finish 34/34 rivals within event limits. The revised Club run needs five reverse/replan recoveries versus none in the prior run, and still has emergency stops; this is not a claim that every avoidance metric or scenario improved. No sampled blocked cell was entered in the new every-tick course check. Raw metrics and caveats: `smoothness-baseline.json`, `smoothness-results.json`, `smoothness-comparison.json`.

The latest browser test samples 20 synthetic seconds at 120 render updates per second: body height/pitch/roll and wheels change between AI ticks, rendered matrices consume the interpolated pose, rivals pass a parked player, and pause/mobile layouts remain functional. This is not a native-phone FPS certification or exhaustive human playtest.

## Retained from 1.4.0

- **Entire game interface in English**, including the original help, pause, settings, camera names, map, expedition discoveries, prompts, accessibility labels and error messages. Existing save keys are unchanged.
- **Earlier corner-speed planning:** a braking-distance envelope anticipates upcoming bends. The final waypoint no longer invents a north-facing corner. Starts align rivals with the navigable route rather than an unsafe direct bearing to the gate.
- **Better traffic decisions:** passing corridors account for other cars' predicted positions. Relative-velocity sensing looks ahead to crossing conflicts. A car alongside or behind no longer repeatedly forces the leading car down to walking pace.
- **Less CPU work:** an already clear preferred steering corridor exits the scan early. Fixed 20-Hz decisions and bounded caches remain.
- **More readable wheel motion:** rival wheel rotation and steering are now interpolated between AI ticks, with bounded spin phases for long sessions. Tire dust/detail is anchored to each rotating wheel instead of stationary world space; antialiased tread grooves and a subtle molded sidewall mark make motion visible on otherwise smooth dark tires. Full authored geometry, world/theme and original player physics are retained. The engine's existing accumulated wheel-spin channel was verified, not incorrectly replaced with angular velocity.

### Historical 1.4 AI comparison

The bundled historical `ai-comparison.json` records the 1.4 result. Running `tools/compare-ai.mjs` again compares the current code to its saved 1.3 baseline. The original comparison covered all 12 actual-terrain events at **normal / Club** difficulty, with the **same maximum pace, terrain, route targets and rival counts** as version 1.3. There are 34 rival finishes per run. No player traffic is present in this comparison.

| Metric | 1.3 baseline | 1.4 revised AI |
|---|---:|---:|
| Average rival finish | 179.13 s | 146.63 s |
| Finished before event limit | 34 / 34 | 34 / 34 |
| Reverse/replan recovery maneuvers | 13 | 0 |

Average completion time fell **18.14%**; the event-average time improved on each of the 12 courses. Every simulation tick in the new comparison remained inside passable sampled grid cells. These results are deterministic simulation evidence—not a guarantee of zero collisions, all traffic situations, human-level skill or real-phone FPS. Cruise and Pro also pass all 12-course finish/safety regressions. Raw baseline and per-event results are in `ai-before-phase4.json` and `ai-comparison.json`.

## Championship / retained features

- **12 race levels**, split into Dust Rookies, Canyon League and Frontier Masters.
- **2–3 visible AI rivals**, live positions, lap/gate guidance and a results screen.
- Top-three finishes unlock the next event: first earns three stars, second two, third one. Collect up to **36 stars**.
- Later events include reverse layouts and two-lap races. These reuse the established five course locations; they are not twelve newly handcrafted tracks.
- Permanent best times/stars, XP, driver ranks and an automatic Continue Career button.
- First successful finishes earn the event's base reward, plus 50 coins per newly earned star. Replays earn 25% of the base reward, plus any new-star improvement bonus. XP rewards also reduce on replays.
- Fourth place awards 15 participation XP but no coins or unlock; timeout awards neither. No entry fees are deducted.
- Next Level, Race Again, Upgrades and Home are available from results.
- Five quick **AI Versus** events and the original five **Solo Time Trials** remain independently available without championship unlocks. Their finish rewards are 220 / 300 / 350 / 450 / 600 coins, plus a one-time 100-coin bonus per course shared between its solo/versus modes. Quick versus is a completion-reward mode; championship is the placement/star mode.

### Smarter AI in this edition

Rivals now use **A* route planning over samples of the actual engine's rock/cliff/tree collision geometry**, not straight gate-to-gate travel alone. The native `navTile` export samples heights, slopes and conservative obstacle clearances, restoring the player's collider cache before returning. Tests compare subsequent original physics with/without navigation sampling.

Routes are planned between connected safe cells, smoothed with a supercover grid visibility check that cannot cut a blocked diagonal corner, and cached for repeat events. At runtime, rivals scan local steering corridors, adjust for corners/slopes, seek a clear passing side, follow slower traffic when passing is unsafe, predict crossing traffic from relative motion, yield, and detect lack of progress. Recovery reverses/replans first, then uses a slower safe line after repeated failures rather than teleporting to the next checkpoint.

The race leaderboard shows racing, overtaking, yielding, avoiding and recovering states. **Cruise / Club / Pro** pace settings persist and apply to the next event. Safety/navigation logic stays active in every mode; there is no player-speed catch-up rubber-banding. Decisions remain at 20 Hz with render interpolation.

Versus/championship gates are projected onto connected navigable grid cells where needed. Most shift only a few metres; two Outlands gate locations required shifts of up to about 40 m. Original solo trial definitions are unchanged. Existing saved times remain preserved, but historical pre-navigation course times are not directly comparable, and quick solo/versus still share their legacy best-time record/reward key.

**Limits:** these remain non-contact arcade cars, not independent full player-physics bodies. Grid sampling is conservative and approximate, not exact continuous tire/body collision, and cannot guarantee zero scenery clipping. They do not ram or physically push the player. There is no multiplayer, traffic-world expansion, neural-network training or claim of human-level racing intelligence.

### Real workshop upgrades

Each owned vehicle has three permanent stages for each component:

| Component | Per stage | Maximum | Stage costs |
|---|---:|---:|---|
| Engine | +8% engine torque | +24% | 180 / 360 / 720 |
| Trail tires | +6% tire grip coefficient | +18% | 160 / 320 / 640 |
| Suspension | +7% damping coefficient | +21% | 200 / 400 / 800 |

These coefficients are implemented in the rebuilt **C++ / WASM vehicle physics**, not cosmetic stat bars or throttle multipliers. Stage zero uses the original coefficients. Torque upgrades do not raise the original drivetrain's speed limiter, and extra damping is not a claim of universally better handling on every surface. All cars share the original base physics rig/cockpit; their installed upgrade stages are independent.

The intended replay loop is **race → earn coins/XP/stars → upgrade or buy a car → retry for a better result → unlock the next event**. Free roam, missions and pickups provide alternatives. There are no energy timers, repair fees, consumables, real-money purchases, or forced waiting periods. Level entry never requires purchasing a particular vehicle. Human playtesting is still needed to refine difficulty.

## Home, garage and exploration

The live 3D home hub includes driver rank/XP, star total, next event, equipped-car garage card, workshop card, free roam, levels, missions, world travel and settings.

### Four full-detail playable vehicles

1. **EXPEDITION 4×4** — original detailed truck, already owned; unchanged original player geometry/materials.
2. **DUNE SCOUT** — 450 coins; rebuilt as a full-detail expedition-derived variant with subtly lowered upper cabin and recolored paint. It shares the original authored mesh/UVs/AO/textures, rather than pretending to be an independently authored SUV.
3. **VELOCE 458** — 1,200 coins; detailed Ferrari 458 model by vicent091036, CC BY 4.0, adapted to the game. Smooth bodywork, authored trim/grilles, seats/cockpit components, rims, brakes and animated wheels replace the previous primitive supercar.
4. **NOMAD XR** — 1,800 coins; now a detailed teal **Car Concept**, by Eric Chadwick / Darmstadt Graphics Group GmbH, based on a CC0 model by Unity Fan, CC BY 4.0. This replaces the previous open-frame primitive buggy; it is now a closed-body concept/rally car, not the old buggy design.

| Vehicle | Full rendered triangles | Mid-distance rival | Far rival |
|---|---:|---:|---:|
| Expedition | 645,214 | Original behavior | Original behavior |
| Scout | 645,214 (shared original) | 44,474 | 11,818 |
| Veloce 458 | 358,346 | 42,838 | 11,602 |
| Nomad XR | 341,794 | 43,614 | 11,887 |

Counts are geometry statistics, **not a claim that all assets have identical artistic fidelity**. Nearby rivals and the selected player car use full geometry. New rival LODs switch beyond 55 m / 140 m, with culling beyond 350 m. The default player's truck and existing world are not downgraded.

The imported models retain authored forms but are adapted to ANI DRIVE's existing comic shader—not their original complete glTF clearcoat/transmission/iridescence systems. AO from Car Concept is baked to vertices. Plate/emblem surfaces are omitted, its rear wheel assemblies are used to rig all four wheels, and materials/scale are adapted to the common expedition driving rig. Glass remains the game's reflective tinted style. The models have detailed visual cockpit geometry, but the **driving-camera cockpit and physical rig are still shared**.

Garage cards show full geometry counts and expose a Model Details / Credits panel. Creator/source/license references and modifications are bundled in `art/vehicles/ATTRIBUTION.md` and in-game credits. Car names/model changes preserve the existing ownership IDs, prices and upgrades. No brand affiliation or endorsement is implied.

### Existing activities retained

- 500 starting coins, 96 one-time 25-coin pickups and ten claimable career missions.
- Eight travel destinations: the original Mesa Valley, Golden Dunes, Red Canyon and Knife Ridge, plus Ember Frontier, Dust Basin, Sunbreak Reach and The Outlands.
- A continuous procedural world, coin trails and decorative survey outposts. The four frontier destinations extend the itinerary; they are not four separately handcrafted new biomes.
- Original expedition map and sixteen original checkpoints through Tab.
- Photo mode, weather/terrain/artwork, quality settings, music, touch controls and gamepad driving support retained.
- Gates, coins and outposts are trigger/decorative objects, not added solid obstacles.

### Saves

Career key: `ani-drive-career-v1`. Existing coins, selected/owned cars, claimed missions, visited regions, pickups, mileage and solo best times are preserved when loading an existing career. Championship, XP and workshop records are added and sanitized. Original graphics settings/checkpoints retain their separate storage.

Progress is local to the browser **and origin**. Moving between file://, localhost, a live preview, or different server ports does not automatically transfer a save. Browser storage restrictions/private mode can prevent persistence. There is no cloud account or save sync.

## Controls

W / Up: throttle · S / Down: brake/reverse · A / D / arrows: steer · Space: handbrake · L: low range · C: camera · R: recover · Tab: original map · P: photo mode · Esc: pause/close menu. Use buttons for the new menus; touch/gamepad driving remains supported. Expansion menus, the original pause/map/photo modes and inactive tabs pause racing/AI updates.

## Optimization without reducing the existing graphics

The original-preserving texture-load, uniform-cache, shader-cleanup, scratch-reuse and hidden-tab changes remain. This edition adds:

- Full authored new car meshes for the player/nearby rivals; separately packed distant rival LODs rather than stripping detail from the selected car.
- Scout shares the original GPU mesh and existing material textures instead of duplicating the large truck asset; its paint/roof variation is shader-controlled and explicitly zero for the default truck.
- Meshoptimizer-compressed geometry and compact material palettes. Draco is build-time only; the shipped browser does not load a second scene engine/model parser.
- Full/mid/far meshes uploaded once per rival type and reused for its instances. Current two-type rival assets occupy about **22.0 MB** of counted vertex/index buffers plus estimated palette mipmaps, excluding the already loaded original truck, world, original textures, driver overhead and framebuffers. This is not total game memory.
- Cached native-collider navigation tiles/routes, bounded terrain caches and bounded 20 Hz catch-up work.
- Reused wheel-matrix views, 5 Hz nearby decoration lists, static decoration/gate height caches, squared distances and a reused identity matrix.

No reduced original asset, forced Low preset, lowered original world draw distance or FPS cap was introduced. Detailed cars cost more than the old primitive cars; the LODs/shared resources mitigate that cost, but **this is not a measured phone FPS/RAM guarantee**. See `ai-profile.json` for an isolated Node CPU diagnostic, which deliberately excludes rendering and is not an end-to-end benchmark.

## Build

```sh
npm ci
npm run build
npm test
```

`npm run build` rebuilds JS and the offline HTML using the supplied updated `game/core.wasm`. To rebuild the engine too, install a compatible Zig toolchain and run:

```sh
ZIG=/absolute/path/to/zig npm run build:engine
```

`npm run assets:detailed` regenerates the added vehicle packs/LODs from the supplied source GLBs using the build-time Draco decoder and sharp. No online asset fetch is needed for normal play or rebuilding from the supplied assets.

A Zig binary can also be obtained through the `ziglang` Python package. Original full asset regeneration still requires the missing Expedition-OBJ input archive; the supplied prepacked game assets are sufficient for normal builds.

Key modules:
- `career-plus.js` / `championship.css`: expanded home, workshop, level browser, race integration and results.
- `championship.js`: level definitions, upgrade economy, save sanitation, ranks and rewards.
- `navigation.js`: connected grid components, A*, collider-sampled route preparation and safe line-of-sight.
- `rivals.js` / `rival-renderer.js`: passing, predictive yielding, recovery, wheel/steering interpolation and shared LOD rendering.
- `driving-intelligence.js`: braking-distance corner preview, clear-corridor exit arcs, dynamic passing-room tests and closest-approach prediction.
- `rival-motion.js`: progressive controls, moving-ground suspension springs, curved stopping forecast, swept integration and full-pose interpolation.
- `race-map.js`: shared course geometry, telemetry, corridor-aware guidance, coordinate projection and map painting.
- `vehicle-finish.js`: Veloce-only material refinement, without changing authored geometry or metadata.
- `detailed-models.js` / `detailed-materials.js`: packed detailed assets and palette data.
- `tools/pack-detailed.mjs` / `gltf-reader.mjs`: reproducible build-time model conversion.
- `art/vehicles/`: licensed model sources, legal text, attribution and mesh statistics.
- `source/engine/vehicle.hpp` / `main.cpp`: real tuning coefficients and WASM exports.
- Existing `career.js`, `career-data.js`, `vehicles.js` and `frontier.js` retain the original expansion content.

## Verification and limitations

- **140/140 Node tests pass**: prior 120 regressions plus 20 map/telemetry, lap/reverse layout, direction convention, wrong-way/reverse travel, route-corridor guidance, faster pace, committed passing and material-preservation tests. All 12 courses also finish on Cruise / Club / Pro. See `tests-output.txt`.
- All twelve championship events were simulated with the new collider-aware AI on real engine terrain; every rival completed before its event limit and remained in passable sampled cells during periodic checks. This checks the rival navigation/time budget, not a human-driven course or collision-aware driving.
- Engine tests confirm stage-zero coefficients, clamping, finite upgraded physics across all four base regions, and a measurable full-throttle acceleration difference from engine upgrades.
- Browser integration checked v1-save migration, twelve levels/eleven initial locks, a workshop purchase reaching the actual WASM coefficient, moving rivals, menu pause, rendered rivals with no GL error, checkpoint completion/rewards/next event, three-rival quick mode and timeout results.
- The retained 1.4 browser smoke verifies **all four cars** using wheel angles produced by 240 real WASM throttle steps: all four wheel matrices change, and wheel-only rendered pixel differences are detected for each car with no GL errors. It also checks English help/settings, a 20-second synthetic AI race past the parked player, and 390 × 844 garage/championship/workshop layouts with no horizontal page overflow. See `english-motion-results.json` and `verify-english-motion.py`. Earlier full-detail migration/pause/reward browser checks remain in `detail-ai-results.json`; those are historical phase-three evidence, not reruns of every feature in 1.4.
- Historical 1.5 browser checks are `verify-smooth-rivals.py`, `smooth-browser-results.json` and `smooth-offline-results.json`; they verify full body/wheel motion between AI ticks, real renderer matrices, paused AI and mobile menu width, including the final offline file.
- Latest 1.6 map/browser checks: `verify-race-map.py`, `race-map-browser-results.json`, `race-map-offline-results.json`. These cover the full red model, higher fixed rival pace, course painting, real Tab interaction, two-lap/reverse layouts, paused timing, wrong-way warning, 390-pixel mobile layout, hidden driving HUD on map and restoration of free roam. Lap-two/unlocks/heading warnings are synthetic test fixtures, not human races.
- Race completion in the earlier browser test uses **synthetic checkpoint positions**, not an implausibly fast human race. Recorded sub-two-second times are test fixtures, not performance records or suggested target times.
- The offline HTML receives a separate file:// home/WebGL smoke check (`verify-offline.py`). Older phase-one/championship browser results are historical checks, not evidence of every new feature. `verify-championship.py` has been updated for the higher detailed-rival asset budget.
- Browser rendering uses constrained software WebGL, the original Low preset in test-only storage and an emulated MAX_TEXTURE_SIZE of 2048. RAF is frozen after loading to make deterministic screenshots affordable. None of these test-only restrictions are forced in the shipped game.
- Native-phone FPS, long-session memory, every steep player route, full human race balancing and gamepad navigation of the new menus have not been exhaustively validated. No 60-FPS certification is made.

## Credits and rights

Original game, engine, truck, textures, music and dependencies remain credited to their authors; notices are preserved in `game/THIRD-PARTY.txt` and the in-game credits. ANI DRIVE does not imply ownership of Dust Ridge. The copied public repository did not declare a top-level license; public access does not grant blanket commercial reuse or redistribution permission. This is a local modification for the user, not a public website deployment.
