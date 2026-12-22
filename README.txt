NIGHTROOK - PHONE EDITION
========================
Original game by t9t9: https://t9t9.github.io/Nightrook/
Original repository: https://github.com/t9t9/Nightrook
Retained commit: 3343c9c0db77ab70e43ee98f0b5cd6ba712a453a
Unofficial device-ergonomics/efficiency patch to the real game, not a remake.

START / DOWNLOAD
----------------
Extract this ZIP fully and open Nightrook.html in a current browser with
hardware acceleration and WebGL 2. It is self-contained: city, shaders,
models, textures, audio, worker code and WASM are embedded. No account, CDN
or additional game downloads are needed for direct offline play.

Windows: START-PLAY.bat opens a local server and your browser.
macOS: START-PLAY.command, or sh START-PLAY.command in Terminal.
Linux: sh START-PLAY.command, or python3 start_play.py.
The server needs Python 3.8+ and no additional packages. Native Windows/macOS
entry scripts are included but were not executed on their native systems.
Default address: http://127.0.0.1:8776/Nightrook.html
Keep the console open. Ctrl+C stops the server. If the port is busy, close
the other launcher or run python start_play.py --port 8777.

Also retained: Rooftops.html opens the original rooftop start. Corvus.html
is the original Crow Studio, built from unchanged upstream study sources.
Phone changes apply to Nightrook, not the separate studio.

ON YOUR PHONE
-------------
Use the live preview, or host Nightrook.html at an HTTP/HTTPS address.
Android/iOS file-manager previews may not execute the game correctly;
opening through a proper browser URL is more reliable than a file preview.
Landscape is recommended, but portrait controls are supported.

Trusted home Wi-Fi option:
1. Extract the ZIP on your computer and install Python 3.8+ if needed.
2. Run START-PHONE-WIFI.bat or START-PHONE-WIFI.command.
3. Connect the phone to the same trusted Wi-Fi as the computer.
4. Open the printed Phone URL in the phone browser. If the wrong network
   address is printed, find the computer's local IPv4 in network settings,
   then open http://COMPUTER-IP:8776/Nightrook.html using that number.
5. Allow PRIVATE-network access if the firewall prompts; keep the console
   open while playing. Ctrl+C stops it.

Wi-Fi mode opts into LAN exposure (0.0.0.0); use only a trusted network and
do not forward the port to the internet. The server serves only Nightrook,
Rooftops and Corvus HTML, not your source directory or other files. Normal
START-PLAY remains loopback-only. No installable PWA or iOS file-opening
compatibility is promised. The online live preview is temporary and separate
from your downloaded copy.

PHONE IMPROVEMENTS
------------------
- A real dedicated joystick with independent pointer ownership. Turn/climb
  in flight; move on foot. The original crow/flight/collision math is intact.
- Simultaneous joystick, boost/brake and camera touch gestures.
- Third-person: drag the city to orbit; use two city touches to pinch zoom.
  On foot in first-person: drag the city to look. The original first-person
  flight view follows your flight direction rather than adding a new free-look.
- Boost and brake release/cancel explicitly, without leaving held input.
  On foot the Boost button becomes Take off and invokes original takeoff.
- 44px-minimum toolbar, title choices, pause actions and graphics buttons.
- Safe-area/dynamic-height layout and portrait/narrow-landscape bounds.
- Pause / Controls & Settings has an 80-120% control-size slider and a
  left-handed option, saved locally, plus camera reset and time-of-day buttons.
- Rotation, backgrounding and interrupted touches clear movement safely.
- Title/paused game-loop polling now stops rather than repeatedly returning;
  starting/resuming and paused time-of-day transitions wake it appropriately.
  Original animated title rain remains: idle does not mean zero GPU use.
- Reused frame vectors / flock offsets and direct scalar native collision
  calls avoid repeated temporary allocations. Speed/altitude text updates
  only when the displayed integer changes. The hidden phone compass is not
  continuously given new CSS transforms.

NO NEW GRAPHICS REDUCTION
-------------------------
Only the original main.js, game.css and index.html were patched; phone.js
was added. The other 45 copied source files are unchanged. The original
quality engine, preset budgets, geometry, crow model/animation, WASM,
collision/landing, worker streaming, feather/flock logic, camera equations,
lighting, materials, textures, postprocess, weather and audio are retained.
There is no new smaller city, simplified crow, reduced enemy/object count,
downscaled source texture or removed visual feature.

IMPORTANT: Nightrook ALREADY has AUTO, ULTRA, HIGH, MEDIUM and PERF presets,
mobile-specific caps, adaptive scaling and distance LOD. Those existing
choices/limits remain unchanged; this edition does not claim desktop ULTRA
settings on every phone. Choose your preferred original preset in Settings.
Keeping the original quality system is not the same as forcing ULTRA.

Nightrook remains a demanding city renderer. Input/CPU improvements do not
guarantee a frame rate, temperature, battery-life gain or compatibility on
every phone. No physical Android/iOS device benchmark was performed. The
software-WebGL test environment is not representative of a phone GPU.

ORIGINAL GAME / CONTROLS
-------------------------
Collect seven golden feathers in the alleys to summon a flock. Fly, land
near roofs/platforms, walk, then take off. Autopilot is the original pilot,
not a replacement flight simulation. Land may report no nearby safe spot;
that is original safety logic, not an automatic teleport.

Phone: stick to steer/climb/walk; hold Boost or Brake; Land/Take off and View
are on the top toolbar. Autopilot remains available during flight. Pause
opens all original quality/effect options and the new control preferences.
Desktop: A/D turn, W/S climb/dive, Shift boost, X brake, G land, WASD walk,
Space take off, Z autopilot, V view, T time, RMB orbit, wheel zoom, C camera
reset, H HUD, M mute, Esc/P pause. Original in-game manual remains available.

SAVES / LOCAL STORAGE
---------------------
Existing nightrook.* quality/effect preferences retain their upstream keys.
nightrook.phone stores the new size/handedness preferences. Saves are local
to browser and origin. Direct files, server ports and live previews can have
separate storage. Private browsing, cleared data or blocked storage can remove
preferences. No new persistent mission/feather-progress save is claimed.

TESTS AND LIMITS
----------------
preservation-verification.json: changed/unchanged source inventory and native
engine checks. The original native verifier exercised 256 distinct sectors,
96,425 collision solids, collision equality across LODs, vertical corridors,
flight collision and camera sweep. These checks are not a whole human playthrough.
phone-verification.json: actual touch events, multitouch, view switching,
autopilot/manual override, cancel/release, pause/title idle, time-of-day,
phone bounds, preference persistence, walking/landing/takeoff checks.
launcher-verification.json: exact served game/studio/rooftop files, HEAD/cache
headers, and denied source-file routes on Linux.

The phone harness uses Android user-agent + touch emulation in software
Chromium with the ORIGINAL PERF test preset. It renders the initial frame
and full-pipeline screenshot probes. Other functional-test frames suppress
GPU draw submission while running original physics, input, camera and city
streaming, because dense-city software rendering causes severe backpressure.
This is a diagnostic harness only, never a change to the packaged renderer.
Screenshots are actual game captures. They do not prove phone FPS or every
high-quality effect on every browser. Native Safari/iOS and real-device heat
or battery behavior have not been measured.

SOURCE / REBUILD
----------------
Nightrook.html              Complete playable phone edition
Corvus.html                 Original Crow Studio
Rooftops.html               Original rooftop-start redirect
original/                   Retained upstream source, assets, models and README
native/nightrook.wasm       Original compiled engine (also retained upstream)
work/                       Patched source + unchanged renderer/engine sources
provenance.json             Upstream commit and original file hashes
tools/patch.py              Reproducible patch from original sources
tools/phone.js / phone.css  New device ergonomics
tools/build.cjs             Bundles all original assets; converts original GLBs

Development rebuild: npm ci && node tools/build.cjs
Requires Node.js and Python 3. Dependencies are pinned; no npm/Python build
tools are needed to play the HTML. Native .bin model intermediates can be
regenerated from the included original GLBs. The included WASM is reused;
rebuilding it from C++/Rust requires the upstream toolchain (see original
README). Original media/gallery images not used by the game are not bundled.

CREDITS / RIGHTS
----------------
Original game: t9t9. Original notices and attribution retained.
'Petrichor' by Scott Buckley, CC BY 4.0:
https://www.scottbuckley.com.au/library/petrichor/
https://creativecommons.org/licenses/by/4.0/
Three.js r180: MIT; see THIRD-PARTY-NOTICES.txt.
Texture/HDRI/ambience sources and their CC0 credits are in original/README.md.
GitHub declares no overall repository license; public availability does not
grant blanket republication/resale rights. This unofficial local patch grants
none. Game art/content and associated names remain with their rightsholders.
