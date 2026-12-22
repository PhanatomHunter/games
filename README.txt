METAL SUG 4D - PHONE EDITION
============================
Original game by t9t9: https://t9t9.github.io/MetalSug4D/
Repository: https://github.com/t9t9/MetalSug4D
Retained upstream commit: 2302e2c8d647aa55befde066b07d8b8a707dae38
Unofficial local phone-ergonomics and efficiency patch, not a remake.

START ON A COMPUTER
-------------------
Extract this ZIP fully, then open MetalSug4D.html in current Chrome or Edge.
It is one self-contained offline game: no CDN, install, account or network
connection is needed for direct play. WebGL 2 must be enabled.
Alternatively double-click START-PLAY.bat (Windows), or START-PLAY.command
(macOS). The launcher requires Python 3.8+, standard library only, and opens
http://127.0.0.1:8774/MetalSug4D.html. Keep its console open; Ctrl+C stops it.
On Linux: sh START-PLAY.command. macOS may require chmod +x START-PLAY.command
or running it through Terminal. The scripts were not tested on native Windows
or macOS; the Python server was exercised on Linux.

PLAY ON YOUR PHONE
------------------
Use the live preview, or serve the included MetalSug4D.html over HTTP/HTTPS.
The HTML needs no external game assets. Landscape is recommended; portrait
works too. Recent Chrome on Android / Safari on iOS and WebGL 2 are required.
Phone file-manager previews may not run JavaScript/WebGL. If direct opening
fails, use a real browser with an HTTP/HTTPS address instead.

For your own phone over home Wi-Fi:
1. Extract the ZIP on your computer; install Python 3.8+ if needed.
2. Run START-PHONE-WIFI.bat or START-PHONE-WIFI.command.
3. Connect phone and computer to the same TRUSTED Wi-Fi network.
4. Open the printed Phone URL on the phone. If the address is incorrect,
   find the computer's local IPv4 address in its network settings and open
   http://COMPUTER-IP:8774/MetalSug4D.html using that numerical address.
5. Allow PRIVATE-network access if the computer's firewall prompts you.
6. Keep the console open. Ctrl+C stops serving the game.

The Wi-Fi launcher explicitly opts into LAN access (0.0.0.0). It exposes only
the game HTML, never a directory listing or your other files. Do not use it on
public/untrusted networks or forward this port to the internet. Normal
START-PLAY remains loopback-only and cannot be reached from another device.
No HTTPS-only installation/PWA features are claimed. The live preview is
separate from your downloaded copy and may not remain available indefinitely.

WHAT IMPROVED - WITHOUT REMOVING CONTENT
---------------------------------------
- Touch toolbar and view buttons now have at least 44px targets. On narrow
  screens, swipe the bottom view bar to reveal all eight views / Style.
- Notch/home-indicator-aware positioning and dynamic viewport sizing.
- Pause / Audio panel: adjustable touch buttons (80-120%) and left-handed
  joystick/action layout. Settings are saved locally in this browser.
- Larger touch squad buttons for strategy view: ALL, STOP, INF 100, TANK 300.
  They call the original selection/reinforcement logic and retain costs,
  supply caps and insufficient-resources checks. Original HUD remains too.
- Movement/fire reset safely on rotation, interrupted pointers and page exit.
- Lost WebGL context pauses the game and reports restoration in the panel.
- Paused/title game-loop polling stops; resume/deploy restarts it. Original
  animated title artwork/embers remain, so this does not mean zero GPU use.
- Immutable scenery transforms are cached instead of recomposed every frame
  (11 additional objects in the verified scene; existing batches already
  cached most transforms). Animated skyline/far-bank transforms stay live.
- Original hardware-MSAA capability query is cached once rather than queried
  in the per-frame hardware render path. Software fallback remains unchanged.
- Actor membership storage is reused; event actor lookups use a per-frame map
  rather than repeatedly scanning the unit array.

NO NEW GRAPHICS DOWNGRADE
------------------------
Original mission, geometry, textures, foundry meshes, soldier/tank models,
particle systems, explosions, water, reflections, bloom, fog, shadow settings,
volumetric shaders, audio, eight views, pixel/3D styles and combat code remain.
Battle simulation, native physics WASM, models, effects, camera director,
grade, sun/volume shaders and audio sources are byte-for-byte unchanged.
The original game's existing automatic resolution adaptation, distance LOD
and software-GPU fallback are retained, not newly introduced or made harsher.
No low-quality mode, reduced enemy count, removed effect or smaller texture
was added to obtain a misleading performance improvement.

These changes reduce avoidable work and improve phone usability, but do not
make a desktop-class renderer free. No real-device FPS percentage, universal
60 FPS claim, thermal result or Safari-device compatibility guarantee is made.
If a phone cannot support the original renderer, this package does not hide
that by silently cutting effects. Send the phone model/browser for further
specific tuning and testing.

CONTROLS
--------
Phone: joystick to move; hold FIRE for automatic aim; tap JUMP / GRENADE /
BOARD (changes to EXIT when mounted). In first/third-person views, drag the
battlefield to look. Swipe/tap the numbered bar to switch view; Style changes
pixel/3D presentation. Strategy: tap/drag troops to select, tap ground/enemy
to command, use the new larger command buttons, or original HUD/minimap.

Desktop: A/D or WASD; Space to jump; mouse/J to fire; right click/K/G for a
grenade; E to board/exit; 1-8 view; Tab style; P pause; M mute; F fullscreen.
Original in-game Controls/Field Manual has mode-specific instructions.

SAVES
-----
Original high score uses outpost.best. Audio preferences retain upstream
behavior. This patch adds ms4d-phone-v1 for button size/handedness. These are
browser/origin-local; different file paths, servers, ports and private tabs
can have separate storage. This package does not add a mission-checkpoint
save or imply that combat progress survives reload. Blocked storage is caught.

VERIFICATION / FILES
--------------------
phone-verification.json: real touch emulation for simultaneous move/fire,
release/cancel, look, jump/grenade/boarding, all eight view selections,
style toggle, pause/title idle, preferences, and four screen dimensions.
visual-preservation.json: fixed-seed raw game-framebuffer hash and triangle
count equivalence to unmodified upstream at 640x360 in views 1 and 4. This
excludes changed HTML controls and is a software-GPU comparison, not a claim
of identical pixels in every situation or a hardware-performance benchmark.
final-verification.json: final artifact hash, source/asset preservation,
large strategy commands, resource limits, phone panel and local server.
Upstream battle tests exercise JavaScript and WASM play/fight/tank/cycle/RTS
paths. A deliberately non-fighting run still loses as in the original.
Screenshots were captured from the actual game, not generated concept art.

MetalSug4D.html         Complete offline playable file
start_play.py          Restricted local server + optional LAN serving
source/                Buildable modified source
original/              Retained upstream source, tests and README
upstream-index.html    Unmodified public standalone HTML
native/core.wasm       Original native physics/weather engine
provenance.json        Original file hashes and upstream commit
THIRD-PARTY-NOTICES.txt Three.js MIT license
package-lock.json      Pinned build dependencies

Rebuild (development only): npm ci && node tools/build.cjs
Requires Node.js, Python 3, three 0.180.0 and esbuild 0.28.2. Dependencies are
not needed to play. tools/patch.py reconstructs modified sources from the
retained originals; tools/phone.js and phone.css contain the new device UI.
Tests use Python Playwright + installed Chromium. The upstream tests also
use Node Playwright; upstream Chrome channel/path assumptions may need local
adaptation. build/ directories in the upstream repository are historical;
our builder reads native/core.wasm directly.

RIGHTS
------
Creator attribution, public source provenance and existing notices retained.
GitHub metadata declares no overall repository license. Public availability
is not permission to republish, resell or claim authorship; this unofficial
package grants none of those rights. Game art/content and associated names
remain with their respective rightsholders. Three.js is MIT licensed.
