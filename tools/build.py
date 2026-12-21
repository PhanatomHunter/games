"""Build the unlocked offline edition from the retained original game source."""
from pathlib import Path
import base64, json
from unlock import apply_unlocks
ROOT = Path(__file__).resolve().parents[1]
assets = {p.stem: base64.b64encode(p.read_bytes()).decode('ascii') for p in sorted((ROOT/'assets').glob('*.glb'))}
adapter = r'''<script>
// Standalone host adapter. Local content-unlock patches are in tools/unlock.py.
(() => {
  const packed = ASSETS_JSON;
  const urls = new Map();
  const saveKey = 'chromaburn-standalone-save-v1';
  let volatileState = null;
  window.lib = {
    getAsset(id) {
      if (!Object.prototype.hasOwnProperty.call(packed, id)) throw new Error('Unknown asset: ' + id);
      if (!urls.has(id)) {
        const raw = atob(packed[id]);
        const data = new Uint8Array(raw.length);
        for (let n = 0; n < raw.length; n++) data[n] = raw.charCodeAt(n);
        urls.set(id, URL.createObjectURL(new Blob([data], {type: 'model/gltf-binary'})));
        packed[id] = null;
      }
      return {url: urls.get(id)};
    },
    async getUserGameState() {
      try { return {state: JSON.parse(localStorage.getItem(saveKey) || 'null')}; }
      catch (_) { return {state: volatileState}; }
    },
    async saveUserGameState(state) {
      volatileState = JSON.parse(JSON.stringify(state));
      try { localStorage.setItem(saveKey, JSON.stringify(state)); return {success: true}; }
      catch (_) { console.warn('Local save unavailable. Progress lasts only for this session.'); return {success: false}; }
    },
    shouldUseTouchControls() {
      return matchMedia('(pointer:coarse)').matches || navigator.maxTouchPoints > 0;
    },
    haptics: {
      impact() {}, notification() {}, selection() {}, stop() {},
    },
  };
})();
</script>
'''.replace('ASSETS_JSON', json.dumps(assets, separators=(',',':')))
original = apply_unlocks((ROOT/'source/original-game.html').read_text())
assert '</head>' in original and '</body>' in original
output = original.replace('</head>', adapter+'\n</head>', 1).replace('</body>', '''
<script>
// Astrocade normally calls this entry point; standalone starts itself.
window.run('play');
</script>
</body>''', 1)
(ROOT/'CHROMABURN.html').write_text(output)
print('Built CHROMABURN.html:', len(output.encode()), 'bytes;', len(assets), 'embedded packs')
