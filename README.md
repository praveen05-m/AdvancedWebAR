# AdvancedWebAR

Modular WebAR platform scaffolded for four core capabilities:

1. **3D Model / Object Tracking** (`apps/web/src/modules/object-tracking`)
2. **World Tracking** (`apps/web/src/modules/world-tracking`)
3. **Custom Object Upload & Tracking** (`apps/web/src/modules/custom-object`, `services/asset-pipeline`)
4. **3D Information Overlay** (`apps/web/src/modules/info-overlay`)

## Repository Layout

- `apps/web/` — Browser-based WebAR frontend application.
- `services/asset-pipeline/` — Optional preprocessing service for validating, normalizing, and preparing uploaded 3D assets for tracking.
- `docs/` — Architecture notes and module boundary contracts.

## Repository Policy

- Do **not** commit training checkpoints, ML weights, datasets, raw user uploads, or secrets.
- External model artifacts and large 3D assets must be managed outside Git (e.g., object storage or release artifacts).

## Status

Initial repository structure only — feature implementation has not started.
