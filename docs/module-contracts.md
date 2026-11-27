# Module Contracts (Planned)

This document tracks interface boundaries between core platform modules before implementation begins.

## 1. Object Tracking (`apps/web/src/modules/object-tracking`)
- Input: Camera/XR frame stream + registered target descriptors.
- Output: Tracked object ID, confidence score, 6DoF pose (position + quaternion), tracking state (`lost` | `tracking`).

## 2. World Tracking (`apps/web/src/modules/world-tracking`)
- Input: XR session / camera pose.
- Output: Surface hit-test poses, detected planes, and spatial anchor handles.

## 3. Custom Object Upload (`apps/web/src/modules/custom-object` + `services/asset-pipeline`)
- Input: User-uploaded 3D model file (e.g., `.glb`, `.gltf`, `.obj`) + metadata.
- Output: Validated normalized 3D asset reference + tracking target descriptor consumable by `object-tracking`.

## 4. 3D Information Overlay (`apps/web/src/modules/info-overlay`)
- Input: Anchor/object pose stream + overlay schema (title, description, attachment point, visibility rules).
- Output: Synchronized 3D/HUD annotations attached to world or object coordinates.
