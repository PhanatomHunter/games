# Detailed vehicle models — attribution and modifications

## VELOCE 458 / Ferrari 458 Italia
- Author: vicent091036.
- License: Creative Commons Attribution 4.0 International (CC BY 4.0).
- Original page: https://sketchfab.com/models/57bf6cc56931426e87494f554df1dab6 (disabled at retrieval).
- Source distribution used: https://github.com/mrdoob/three.js/blob/r169/examples/models/gltf/ferrari.glb
- Official attribution: https://github.com/mrdoob/three.js/blob/r169/examples/webgl_materials_car.html
- Official license record: https://github.com/mrdoob/three.js/issues/23089 (asset checklist explicitly marks ferrari.glb CC-BY 4.0).
- Changes: decoded/repacked full geometry, rescaled/reoriented for the expedition rig, animated wheel tags, game-style material palette, omitted yellow badge/center surfaces, generated distant-rival LODs.

## NOMAD XR / Car Concept
- Author: Eric Chadwick, © Darmstadt Graphics Group GmbH, 2024.
- Based on a public-domain/CC0 concept-car model by Unity Fan.
- License: CC BY 4.0. See the supplied `LICENSE.md` from the model distribution.
- Source: https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept
- Description and creator credit: https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/CarConcept/README.md
- Changes: rescaled/repacked geometry, wheel rig adaptation using rear-wheel geometry for all four animated wheels, per-vertex baking of supplied AO, material palette adaptation, selected double-sided surfaces expanded, plate/emblem surfaces omitted, teal finish, distant-rival LODs.
- The original model's clearcoat/transmission/iridescence and texture material system is adapted to ANI DRIVE's existing comic shader; it is not a complete glTF PBR renderer.

## DUNE SCOUT
- Derived from the existing supplied Dust Ridge Expedition mesh, UVs, AO and original texture maps; same underlying full-detail geometry.
- Changes: shader-based 12% lowering of upper surfaces above 1.6 m, selective paint recoloring, dedicated distant-rival LODs.
- This is an expedition variant, not an independently authored SUV.
- Underlying asset rights/notices remain those of the original project. No new license to its underlying work is granted here.

## License text and marks
CC BY 4.0: https://creativecommons.org/licenses/by/4.0/
Full legal text is supplied as `CC-BY-4.0.txt`.
Model licenses do not grant trademark rights. Brand/trademark/logotype ownership remains with its respective owner; no affiliation, sponsorship or endorsement is implied.

Runtime uses packed `.bin` files, not Draco or a third-party scene loader. `draco3dgltf` is a build-time dependency only (Apache-2.0; its package license is retained by npm).
