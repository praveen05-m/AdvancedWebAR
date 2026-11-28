# WebAR Frontend (`apps/web`)

React + Vite + TypeScript + React Three Fiber (R3F) + Three.js WebAR client.

## Quickstart

```bash
npm install
npm run dev
```

- **Local URL:** `http://localhost:5173`
- **LAN / Mobile URL (same Wi-Fi):** `http://<PC-LAN-IP>:5173` (Vite listens on `0.0.0.0:5173`)
- **HTTPS LAN dev server (required by mobile browsers for WebXR & camera over Wi-Fi):**
  ```bash
  npm run dev:https
  ```
  Opens `https://<PC-LAN-IP>:5173` using a self-signed dev certificate via `@vitejs/plugin-basic-ssl`.
- **Production build:**
  ```bash
  npm run build
  ```

## Directory Responsibilities

- `public/` — Static web assets (icons, manifest).
- `src/core/` — WebXR `immersive-ar` session lifecycle (`xrSession.ts`) and honest browser/device capability checks (`capabilities.ts`).
- `src/rendering/` — Shared R3F `<Canvas>`, lighting, and procedural 3D models decoupled from tracking modules.
- `src/modules/model-ar/` — Phase 1 Model AR interactive 3D placement and transform stage.
- `src/modules/world-tracking/` — World AR module with real WebXR `immersive-ar` + `hit-test` support when available, and a clearly labeled Non-WebXR Demo Fallback otherwise.
- `src/modules/object-tracking/` — Phase 2+ 6DoF Object Tracking contracts ready to plug into `src/rendering/` without rewriting the R3F layer.
- `src/modules/custom-object/` — Reserved for custom 3D object upload & registration.
- `src/modules/info-overlay/` — Reserved for 3D Information Overlay.
- `src/ui/` — Mobile-friendly application shell, mode selector, and capability/debug panel.
- `src/shared/` — Shared TypeScript types and model definitions.
- `tests/` — Unit and integration test suites.
