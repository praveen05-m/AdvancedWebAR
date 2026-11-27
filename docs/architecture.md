# Architecture Overview

## Goals

Support a unified browser-based WebAR platform with clean separation between tracking backends, rendering, custom asset onboarding, and spatial UI overlays.

## Core Pillars

1. **3D Model / Object Tracking** — Detects and tracks known 3D objects and estimates 6DoF pose.
2. **World Tracking** — Detects real-world surfaces/planes and maintains persistent spatial anchors (e.g., WebXR hit-test / SLAM adapters).
3. **Custom Object Upload & Tracking** — Accepts user-supplied 3D models, validates and normalizes them via the asset pipeline, and registers them as trackable targets.
4. **3D Information Overlay** — Renders anchored 3D callouts, pins, and contextual metadata cards aligned to tracked objects or world anchors.

## Separation of Concerns

- `apps/web` owns camera/XR session management, rendering, tracking adapters, upload UX, and 3D overlays.
- `services/asset-pipeline` owns heavy offline/server-side preprocessing (mesh validation, optimization, target generation) without coupling the frontend to ML training artifacts.
