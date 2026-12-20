from pathlib import Path
# One-time source migration; no runtime DOM translation or changed save keys.
translations={
'낮은 언덕과 마른 하천 사이로 펼쳐지는 넓은 사막':'Open desert, low hills and dry riverbeds',
'바람이 만든 SAND 능선과 접지력이 낮은 급경사':'Wind-carved sand ridges and steep, low-grip slopes',
'그늘진 사암 절벽 사이의 돌턱과 울퉁불퉁한 강바닥':'Rock shelves and rough riverbeds between shaded sandstone cliffs',
'양옆으로 낭떠러지가 이어지는 고지대의 ROCK 비탈':'Exposed highland rock slopes with steep drops on both sides',
'Ultra 속도':'Top speed','주행 거리':'Distance driven','해발 고도':'Elevation',
'가속 · 전진':'Throttle / forward','브레이크 · 길게 눌러 후진':'Brake / hold to reverse','조향':'Steering',
'고속 4H · 저속 4L 전환':'4H / 4L transfer range','카메라 변경 · 뒤보기':'Camera / look behind',
'최근 안전한 위치로 복구':'Recover to a recent safe position','포토 모드 · 계기 표시':'Photo mode / toggle HUD','전체 화면 · 소리':'Fullscreen / sound','일시 정지 · 돌아가기':'Pause / back',
'탐사 기록 초기화':'Reset expedition checkpoints','조작 방법':'Controls','출발 지점':'Starting region',
'계속 주행':'Resume driving','로비로 돌아가기':'Return home',
'지역마다 깃발 4개를 자유로운 순서로 찾아보세요.':'Find each region\'s four expedition flags in any order.',
'주황색 깃발 가까이 주행해 체크포인트 16곳을 찾아보세요. 순서는 자유이며 진행 상황은 이 브라우저에 저장됩니다. 미니맵은 차량 앞쪽, 탐사 지도는 북쪽이 위입니다.':'Choose Levels for AI championships, Races for quick events, or Free Roam to explore. The original expedition has 16 orange flags to find in any order. Progress saves in this browser. The minimap faces forward; the expedition map faces north.',
'마우스로 드래그하면 주변을 볼 수 있고 휠로 거리를 조절합니다. 시속 25km 이하에서':'Drag to look around and use the mouse wheel to zoom. Below 25 km/h, select',
'로 바꾸면 험한 ROCK를 천천히 넘을 수 있어요. 비탈에서는 차체의 좌우 기울기와 바퀴 접지 상태를 살펴보세요.':' for low-range crawling. On slopes, watch body roll and tire contact.',
'미니맵을 누르거나 Tab 키로 지도를 엽니다. 깃발이나 원하는 곳을 찍으면 방향과 거리가 표시됩니다. H 키로 화면 표시 전체를 숨길 수 있습니다. 포토 모드에서는 C 키로 실내와 외관을 전환합니다.':'Click the minimap or press Tab to open the expedition map. Select a flag or location for bearing and distance guidance. H toggles the HUD. In photo mode, C switches interior and exterior views.',
'게임패드의 왼쪽 스틱으로 조향하고 RT로 가속, LT로 제동합니다. A는 주차 브레이크, X는 구동 전환, Y는 시점, B는 차량 복구입니다.':'Gamepad: left stick steers, RT accelerates and LT brakes. A is the handbrake, X changes transfer range, Y changes camera and B recovers the vehicle.',
'그래픽 자동 조정':'Automatic quality adjustment',
'Ultra로 시작하고 주행 중 화면이 계속 끊기면 High으로 조정합니다. 품질을 직접 고르면 해당 설정으로 고정됩니다.':'Automatic mode can adjust quality after sustained slow frames. Select a quality level manually to keep it fixed.',
'전체 음량':'Master volume','배경음악':'Music volume','노면에 따른 카메라 흔들림':'Terrain camera motion','주행 가이드 표시':'Driving guidance','터치 조작 버튼':'Touch controls',
'저장된 체크포인트 ':'This permanently removes the ',
'개의 발견 기록을 모두 지웁니다. 이 작업은 되돌릴 수 없습니다.':' discovered expedition checkpoint records. This cannot be undone. Career cars, coins and upgrades are not reset.',
'기록 지우기':'Erase checkpoint records','취소':'Cancel',
'차량이 OVERTURNED됐습니다':'Vehicle overturned',
'ANI DRIVE 로고와 붉은 사암 협곡을 달리는 사륜구동 탐사차':'ANI DRIVE and an expedition vehicle in a red sandstone canyon',
'3D 오프로드 사막':'3D off-road desert','사막을 불러오는 중':'Loading the desert',
'빨간색 SUPER HERO':'Red Super Hero paint','주황색 RALLY-38':'Orange Rally-38 paint',
'발견한 CHECKPOINTS':'Discovered checkpoints','이전 STARTING REGION':'Previous starting region','다음 STARTING REGION':'Next starting region','STARTING REGION 선택':'Choose a starting region','메사 계곡':'Mesa Valley',
'탐사 MAP 열기':'Open expedition map','탐사 MAP Tab':'Expedition map / Tab','탐사 MAP':'Expedition map','지형 미니맵':'Terrain minimap','미니맵 · ':'Minimap / ',
'CAMERA 변경 C':'Change camera / C','CAMERA 변경':'Change camera',
'각 바퀴의 서스펜션 압축량':'Suspension compression for each wheel','구동 모드 L':'Transfer range / L',
'차량 위치':'Vehicle position','표시 지점':'Waypoint','등고선 간격 ':'Contour interval ',
'MAP 확대':'Zoom in','MAP 축소':'Zoom out','깃발을 선택하거나 원하는 위치를 찍으세요':'Select a flag or choose a location','표시 지우기':'Clear waypoint',
'드래그로 회전 · 휠로 확대':'Drag to orbit / scroll to zoom','실내와 외관 전환 C':'Switch interior / exterior / C','실내 보기':'Interior view','외관 보기':'Exterior view','사진 저장':'Save photo',
'추적 시점':'Chase camera','운전석':'Cockpit','바퀴 시점':'Wheel camera','넓은 시야':'Wide camera','보닛 시점':'Hood camera',
'WebGL 2를 지원하는 브라우저와 하드웨어 가속이 필요합니다.':'A WebGL 2 browser with hardware acceleration is required.',
'화면을 불러오지 못했습니다.':'Unable to load the game.',
'칼날 능선  ·  4L 저속 기어':'Knife Ridge / 4L low range','탐사 기록을 초기화했습니다':'Expedition checkpoint records reset',
'이 브라우저에서는 전체 화면을 사용할 수 없습니다.':'Fullscreen is not available in this browser.',
'시속 25km 이하에서 4L로 바꿀 수 있습니다':'Slow below 25 km/h to select 4L','4L  ·  저속 기어':'4L / low range','4H  ·  고속 기어':'4H / high range',
'저장할 수 없습니다.':'Unable to save the photo.','사진을 저장했습니다':'Photo saved','안전한 위치로 복구했습니다':'Recovered to a safe position',
'그래픽 연결이 끊겼습니다. 다시 시작해 주세요.':'The graphics context was lost. Please reload the game.',
'쌍둥이 바위':'Twin Rocks','서쪽 돌문':'Western Arch','마른 물길':'Dry Wash','남쪽 언덕':'South Hill',
'바람 마루':'Wind Crest','황금 봉우리':'Golden Peak','물결 사구':'Ripple Dunes','모래 분지':'Sand Basin',
'협곡 바닥':'Canyon Floor','적벽 고개':'Redwall Pass','그늘진 여울':'Shaded Ford','사암 전망대':'Sandstone Lookout',
'칼날 등성이':'Knife Crest','북쪽 안부':'North Saddle','하늘 봉우리':'Sky Peak','산기슭':'Foothills',
'사막 탐사 완료':'Desert expedition complete',' 탐사 완료':' exploration complete',' 발견':' discovered',
'이번 세션  ·  ':'This session / ','     ·     전체  ':' / TOTAL ','다음  ›  ':'Next > ',
'에 도착했습니다':' reached','전체 탐사 완료':'All regions explored','지역 탐사 완료':'Region explored',
' 위치 표시':' map marker',' 완료':' completed',' 선택':' select',
'소리 켜기':'Enable sound','소리 끄기':'Mute sound','소리 M':'Sound / M',
'주차 브레이크':'Handbrake','탐사 지도':'Expedition map','포토 모드':'Photo mode','차량 복구 R':'Recover vehicle / R','차량 복구':'Recover vehicle','일시 정지 Esc':'Pause / Esc','일시 정지':'Pause',
'전체 화면 F':'Fullscreen / F','전체 화면':'Fullscreen','창 모드':'Windowed mode','돌아가기':'Back','좌회전':'Steer left','우회전':'Steer right','난이도':'Difficulty','닫기':'Close','해발 ':'Elevation ','설정':'Settings','소리':'Sound','로비　':'Home / ','주행　':'Driving / '
}
for path in Path('source/web').iterdir():
 if path.suffix not in ('.js','.html','.css'):continue
 text=path.read_text()
 for old,new in sorted(translations.items(),key=lambda p:-len(p[0])):
  # Apostrophes are escaped for source string literals; HTML is unaffected by escaping below.
  if path.suffix=='.js':new=new.replace("'","\\'")
  text=text.replace(old,new)
 path.write_text(text)
remaining=[]
for p in Path('source/web').iterdir():
 if p.suffix in ('.js','.html','.css'):
  for i,line in enumerate(p.read_text().splitlines(),1):
   if any('\uac00'<=c<='\ud7a3' for c in line):remaining.append((str(p),i,line))
for item in remaining:print(*item)
assert not remaining,'Untranslated Korean remains'
print('English source migration complete.')
