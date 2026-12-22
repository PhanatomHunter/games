# NIGHTROOK

**[Play in your browser · 브라우저에서 바로 플레이](https://t9t9.github.io/Nightrook/)**　·　[Start above the rooftops](https://t9t9.github.io/Nightrook/?start=rooftops)　·　[Crow Studio](https://t9t9.github.io/Nightrook/Corvus.html)

<a href="https://t9t9.github.io/Nightrook/"><img src="media/flight.gif" width="800" height="450" alt="A crow gliding through the alleys of Kowloon"></a>

[Watch 20 seconds of gameplay in 1080p](media/Nightrook.mp4)

## Seven feathers over Kowloon

One crow flies alone through a city built room by room. A kitchen light comes on above a narrow passage. A roof rises out of the rain. Follow the golden feathers between the balconies. When you find the seventh, look back at the birds flying with you.

## 구룡성채의 일곱 깃털

방 하나씩 덧붙여 지은 도시 위를 까마귀 한 마리가 홀로 납니다. 좁은 골목 위로 부엌 불이 켜지고 빗속에서 지붕이 모습을 드러냅니다. 발코니 사이에 흩어진 금빛 깃털을 따라가 보세요. 일곱 번째 깃털을 찾으면 뒤를 돌아보세요. 어느새 다른 까마귀들이 함께 날고 있을 겁니다.

## Controls · 조작법

| Input | In flight | 비행 중 |
|---|---|---|
| Space / Z | Start flight / toggle autopilot | 비행 시작 / 자율 비행 |
| A D / W S | Turn / climb and dive | 선회 / 상승·하강 |
| Shift / X | Boost / brake | 가속 / 감속 |
| G | Land nearby, then walk with WASD and take off with Space | 착지 후 WASD로 걷기, Space로 이륙 |
| V / RMB drag / wheel / C | Change view / orbit / zoom / reset camera | 시점 전환 / 회전 / 줌 / 카메라 복귀 |
| T / H / Esc | Time of day / HUD / pause and settings | 시간대 / 화면 표시 / 일시정지 및 설정 |

## Development · 개발

C++ generates stacked homes and rooftop landing surfaces as you fly. Rust handles flight and collision response. Both run in WebAssembly. Three.js and WebGL 2 render the city, with parallax interiors, independently timed windows and a three-second transition between night, day and sunset. The public build uses procedural feather textures. Use a desktop browser with hardware acceleration enabled. The game UI is in English.

비행 경로에 따라 C++이 집과 지붕의 착지면을 생성하고 Rust가 비행과 충돌을 계산합니다. 두 모듈은 WebAssembly로 실행됩니다. Three.js와 WebGL 2로 창 너머의 시차와 집마다 다른 점등 시간을 표현했습니다. 밤, 낮, 노을은 3초 동안 바뀝니다. 공개판은 절차적으로 만든 깃털 질감을 사용합니다. 하드웨어 가속을 켠 데스크톱 브라우저를 권장하며 게임 화면은 영어로 표시됩니다.

## Gameplay · 플레이 화면

<img src="media/01.jpg" width="49%" alt="Into the alley"> <img src="media/02.jpg" width="49%" alt="Window lights">

<img src="media/03.jpg" width="49%" alt="Across the balconies"> <img src="media/04.jpg" width="49%" alt="The deep street">

<img src="media/05.jpg" width="49%" alt="Daybreak"> <img src="media/06.jpg" width="49%" alt="Sunset">

<img src="media/07.jpg" width="49%" alt="Over the rooftops"> <img src="media/08.jpg" width="49%" alt="A quiet perch">

<img src="media/09.jpg" width="49%" alt="Folded wings"> <img src="media/10.jpg" width="49%" alt="Climbing">

<img src="media/11.jpg" width="49%" alt="Looking down"> <img src="media/12.jpg" width="49%" alt="Last light">


## Build

The root index.html is self-contained. For a fresh bundle, install Node.js 22, open source/Nightrook and run `npm install`, then `npm run pack`. This uses the included WebAssembly file. To rebuild it too, use Windows PowerShell 7, set EMSDK to your Emscripten SDK directory, install Rust with `rustup target add wasm32-unknown-emscripten` and run `npm run build`. Copy Nightrook.html to the repository root as index.html and copy Corvus.html alongside it. Keep the root Rooftops.html redirect.

## Credits

**'Petrichor' by Scott Buckley – released under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) · [www.scottbuckley.com.au](https://www.scottbuckley.com.au/library/petrichor/)**. Converted to Opus, mixed and excerpted with a fade in the video.

- [Three.js](https://github.com/mrdoob/three.js/tree/r180) r180, MIT notice embedded in the builds.
- [Worn Cracked Plaster](https://polyhaven.com/a/worn_cracked_plaster) by Amal Kumar, [Rusty Corrugated Iron](https://polyhaven.com/a/rusty_corrugated_iron) by Charlotte Baglioni and [Shanghai Bund](https://polyhaven.com/a/shanghai_bund) by Greg Zaal via Poly Haven, CC0.
- Ambience edited from [RyanKingArt](https://freesound.org/people/RyanKingArt/sounds/607228/), [rasfrecci_w_donna](https://freesound.org/people/rasfrecci_w_donna/sounds/347020/) and [mycompasstv](https://freesound.org/people/mycompasstv/sounds/474569/) on Freesound, CC0.
- Title illustration and selected building textures generated with OpenAI image tools. All twelve stills and the clip were captured in the playable game.

