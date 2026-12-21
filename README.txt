CHROMABURN - All Content Unlocked Edition
======================================
Original creator: @canadiangamer123 on Astrocade
Original game: https://www.astrocade.com/s/PSUMF3BAdB

UNLOCKED IN THIS EDITION
------------------------
All existing Time Trial, Season and Endless modes; all four courses; free
selection of all four season rounds; all 12 paints and all 12 graffiti designs.
These are local gameplay unlocks, not additional downloadable mods. No fake
medals, lap records, titles or completed rounds are added to your save.
All original difficulty settings remain available.

START & PLAY (NEW LOCAL-SERVER LAUNCHER)
--------------------------------------
1. Extract this ZIP completely. Do not run from inside the ZIP preview.
2. Windows: double-click START-PLAY.bat.
   macOS: double-click START-PLAY.command. If execution permission is missing,
   open Terminal in this folder and run: sh START-PLAY.command
   Linux: run sh START-PLAY.command
3. Your default browser opens Chromaburn automatically. Press Fly Now.
4. Keep the launcher window open while playing. Press Ctrl+C or close that
   window when finished. No internet connection is needed.

The server launcher requires Python 3.8+ (no extra packages). Windows launcher
checks py, python and python3. Install from https://www.python.org/downloads/
if needed; enable Add Python to PATH on Windows.

The server listens only on this computer at http://127.0.0.1:8769/ and only
serves CHROMABURN.html. If the port is busy, close another running copy.
If the browser does not open, copy the Play here address from the console.
Advanced: python start_play.py --no-browser or --port 8770
Changing the port changes the browser save location.

PLAY WITHOUT PYTHON / WITHOUT A SERVER
--------------------------------------
Double-click CHROMABURN.html and open it in current Chrome or Edge. Press
Fly Now. This still works independently. The game and all eight original
asset packs are inside that HTML; no account or internet is required.

Use a browser with WebGL 2 and hardware acceleration enabled. A desktop or
laptop is recommended. Mobile file-opening behavior varies by browser/OS;
if a file manager only shows a document preview, open the file in a browser.
The game's original portrait layout and touch controls are preserved.

CONTROLS (original)
-------------------
A / D or left / right arrows : Steer
Q / E                       : Air brake
S or down arrow             : Brake
Shift                       : Boost
Space                       : Hop
Use the on-screen pause button to pause.
On touch screens, use the original left-thumb stick, boost and hop controls.
Skim obstacles to refill boost.

SAVES
-----
Progress and settings are stored locally in this browser, not in Astrocade.
Your Astrocade account save is not imported or synchronized.
The launcher URL and a directly opened HTML file have separate browser
storage; existing direct-file progress is not automatically transferred.
Use the same browser and keep the HTML in the same location. Browser data
cleanup, private browsing, or moving the file may remove/isolate the save.
If browser storage is blocked, progress may last for the current session only.

WHAT WAS CHANGED
----------------
This is the publicly served Chromaburn game bundle, not a remake or an
inspired replacement. The original assets, graphics and driving mechanics are retained. The
original unmodified game source is retained in source/original-game.html.
A small separate adapter embeds the public asset packs, replaces host asset
lookup and cloud saves with offline assets/local browser storage, and calls
the original run('play') entry point. Platform page, ads, account features,
and social features are not part of this standalone package.
Local cosmetic ownership and season-round selection checks are changed by
tools/unlock.py. All existing modes/courses were already available outside
the sequential Season; now Season rounds can also be selected freely.
Season results still use real driving performance; opening a later round
does not fabricate clears of earlier rounds. No account/purchase services
are changed. Earlier ZIPs remain the original progression edition.

FILES
-----
START-PLAY.bat                Windows server + browser launcher
START-PLAY.command            macOS / Linux launcher
start_play.py                 Local server (Python standard library)
launcher-verification.json    Launcher test results
CHROMABURN.html                Self-contained unlocked playable game
unlock-verification.json       Unlock selection and mode-start checks
unlocked-menu.png              Unlocked edition menu screenshot
unlocked-hangar.png            Unlocked edition hangar screenshot
tools/unlock.py                Explicit local-gameplay patch list
source/original-game.html      Unmodified publicly served game code
source/provenance.json         Source URLs, creator, asset hashes and sizes
assets/*.glb                  Original eight public asset packs
THIRD-PARTY-NOTICES.txt        Three.js MIT license
verification.json             Automated offline verification results
verification-race.png         Offline browser race screenshot
tools/build.py               Rebuild the single HTML (Python standard library)
tools/verify.py              Development checks (requires Playwright + Chromium)

RIGHTS / ATTRIBUTION
--------------------
Chromaburn and its artwork/game content remain the property of their
respective creators/rightsholders. Original creator attribution is retained
here; see source/provenance.json. No open-source license for the overall game
was established. Public availability is not a license to republish, resell,
or claim authorship. This package does not grant any such rights.
Three.js is MIT licensed; its notice is included separately.

LIMITATIONS
-----------
This is an unofficial browser package, not a native Windows/Android app.
Graphics and performance depend on your device and browser. No universal
phone performance claim is made. See verification.json for exactly what was
tested; automated checks do not establish a full playthrough or every unlock.
