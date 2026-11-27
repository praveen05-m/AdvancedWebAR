# Asset Pipeline Service (`services/asset-pipeline`)

Optional backend/worker service for custom 3D object onboarding:

- File format & size validation (`.glb`, `.gltf`, `.obj`, etc.)
- Mesh normalization (scale, orientation, pivot alignment)
- Tracking target/descriptor preparation for `apps/web/src/modules/object-tracking`

## Artifact Policy

No ML checkpoints, model weights, datasets, or user-uploaded files are stored in this repository. Runtime storage and model downloads are configured via environment variables (see root `.env.example`).
