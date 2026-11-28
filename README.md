# AdvancedWebAR

Modular browser-based WebAR platform built with **React + TypeScript + Vite + React Three Fiber (R3F) + Three.js**.

## Core Modules

1. **Model AR** (`apps/web/src/modules/model-ar`)
   - Genuine WebXR camera-based 3D model placement on supported devices, plus an explicitly labeled **3D Model Preview Stage (Non-AR)** on desktop/unsupported browsers.
   - Model selection, placement, scaling, rotation, removal, and validated client-side `.glb`/`.gltf` model uploads.
2. **World AR** (`apps/web/src/modules/world-tracking`, `apps/web/src/core/xrSession.ts`)
   - Real WebXR `immersive-ar`, live `hit-test` surface reticle, and persistent session `XRAnchor` tracking (`hitResult.createAnchor()` + per-frame `anchorSpace` updates).
   - Honest capability checks and explicitly labeled **Non-WebXR Demo Fallback (Not Real World AR)** when unsupported.
3. **Object Tracking + 3D Information Overlay** (`apps/web/src/modules/object-tracking`, `apps/web/src/modules/info-overlay`)
   - Live camera neural object detection via lazy-loaded TensorFlow.js **COCO-SSD** (`lite_mobilenet_v2`, 80 pretrained classes) with greedy IoU multi-object tracking and EMA/SLERP smoothing.
   - Decoupled object information catalog displaying name, category, specs, confidence, honest pose type (`2D NN Detection (Not 6DoF)` vs `6DoF Neural`), and 3D model attachment.
   - Isolated optional **WebAR.rocks.object** 6DoF adapter (`adapters/webarRocksAdapter.ts`) with zero third-party weights or checkpoints stored in Git.
4. **Custom Object & Model Registration** (`apps/web/src/modules/custom-object`, `services/asset-pipeline`)
   - Local `.glb`/`.gltf` header/schema validation, Three.js bounding-box normalization, custom object info metadata registration, and optional WebAR.rocks target descriptor registration.

## Quickstart

```bash
cd apps/web
npm install
npm run test          # Automated Vitest unit & integration suite
npm run build         # TypeScript + Vite production build
npm run dev:https     # HTTPS LAN server on 0.0.0.0:5173 for mobile testing
```

For remote testing across networks (valid public HTTPS certificate):
```bash
cloudflared tunnel --url https://localhost:5173 --no-tls-verify
```

## Documentation

- [Algorithm Pipeline & Verification Audit](docs/algorithm-pipeline.md)
- [System Architecture & Diagrams](docs/architecture.md)
- [Module Contracts](docs/module-contracts.md)
- [Mobile & Network Testing Guide](docs/mobile-testing-guide.md)
- [Web Frontend Guide](apps/web/README.md)

## Repository Policy

- Do **not** commit training checkpoints, ML weights, datasets, raw user uploads, or secrets.
- External model artifacts and large 3D assets must be managed outside Git.
