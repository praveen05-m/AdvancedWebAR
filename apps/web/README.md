# WebAR Frontend (`apps/web`)

React + Vite + TypeScript + React Three Fiber (R3F) + Three.js WebAR application.

## Scripts

```bash
npm install
npm run dev           # HTTP LAN dev server (0.0.0.0:5173)
npm run dev:https     # HTTPS LAN dev server (0.0.0.0:5173, self-signed dev cert)
npm run test          # Run Vitest unit & integration tests
npm run typecheck     # TypeScript strict check
npm run build         # TypeScript + Vite production build
```

## Directory Layout

- `src/core/` — Capability checks (`capabilities.ts`) and WebXR `immersive-ar` + `hit-test` + `XRAnchor` session manager (`xrSession.ts`).
- `src/rendering/` — Shared R3F `<Canvas>`, lighting, procedural models, and auto-normalized `.glb`/`.gltf` renderer (`ModelRenderer.tsx`, `UploadedGltfModel.tsx`).
- `src/modules/model-ar/` — Model AR (camera WebXR placement when supported + explicitly labeled Non-AR 3D preview stage).
- `src/modules/world-tracking/` — World AR (`hit-test` reticle, persistent `XRAnchor` updates, and honest Non-WebXR demo fallback).
- `src/modules/object-tracking/` — Pretrained TensorFlow.js COCO-SSD detector, pure IoU/EMA/SLERP `MultiObjectTracker`, and isolated optional `WebARRocksObjectAdapter`.
- `src/modules/custom-object/` — Client-side `.glb`/`.gltf` validator, display-name normalization, custom metadata registration drawer.
- `src/modules/info-overlay/` — Decoupled object information catalog, bounding-box HUD cards, and R3F 3D spatial pins.
- `src/ui/` — Mobile-friendly shell, mode selector (`Model AR | World AR | Object Tracking`), and capability/debug panel.
- `tests/` — Vitest automated unit & integration tests (`tracker`, `customObject`, `infoOverlay`, `capabilities`, `xrSession`).
