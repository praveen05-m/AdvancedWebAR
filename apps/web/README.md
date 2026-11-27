# WebAR Frontend (`apps/web`)

Browser-based WebAR client scaffold.

## Directory Responsibilities

- `public/` — Static web assets (icons, manifest).
- `src/core/` — AR/WebXR session lifecycle, camera pipeline, tracking mode coordinator, device capability checks.
- `src/rendering/` — 3D scene graph, lighting, occlusion helpers, debug visualizers.
- `src/modules/object-tracking/` — 3D Model / Object Tracking module.
- `src/modules/world-tracking/` — World Tracking module.
- `src/modules/custom-object/` — Custom 3D object upload & tracking registration module.
- `src/modules/info-overlay/` — 3D Information Overlay module.
- `src/ui/` — Application shell, mode controls, upload drawer, overlay inspector.
- `src/shared/` — Shared types, pose/math utilities, constants.
- `tests/` — Unit and integration test suites.
