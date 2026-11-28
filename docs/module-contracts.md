# Module Contracts

This document specifies the enforced TypeScript interface boundaries across the `apps/web` modules so tracking backends, asset loaders, information registries, and R3F rendering remain cleanly decoupled.

---

## 1. Shared Rendering Layer (`apps/web/src/rendering/`)
- **Contract:** Accepts pure declarative props (`PlacedModelInstance[]`, `TrackedObjectPose[]`, `isWebXRActive`, `onRendererReady`).
- **Rule:** Never imports detector weights, TensorFlow.js, WebAR.rocks globals, or camera stream logic. Adding a new tracking backend requires zero changes to `ARSceneCanvas.tsx`.

## 2. World Tracking (`apps/web/src/modules/world-tracking/` + `src/core/xrSession.ts`)
- **Input:** `THREE.WebGLRenderer`, optional `dom-overlay` root element, active `ModelAssetId`.
- **Output:**
  - `WorldARSessionState`: `'idle' | 'requesting' | 'active-hit-test' | 'active-no-hit-test' | 'error'`
  - `HitPoseSnapshot`: `{ position: Vec3Tuple; quaternion: QuatTuple; hitResult?: XRHitTestResult }`
  - `PlacedModelInstance[]` with `anchorHandle?: XRAnchor` updated every `XRFrame` via `xrFrame.getPose(anchor.anchorSpace, referenceSpace)` when `'anchors'` is supported.

## 3. Model AR (`apps/web/src/modules/model-ar/`)
- **Input:** Built-in procedural presets + validated custom `.glb`/`.gltf` assets from `custom-object`, plus optional WebXR session handle or active `TrackedObjectPose` for object attachment.
- **Output:** Interactive placed model instances supporting selection, scaling (`0.3x–2.5x`), Y-rotation (`0°–360°`), removal, and explicit provenance (`'webxr-model-ar' | 'object-attached' | 'model-stage-preview'`).

## 4. Object Tracking (`apps/web/src/modules/object-tracking/`)
- **Detector Contract (`ObjectDetectorBackend`):**
  - `initialize(): Promise<void>`
  - `detect(video: HTMLVideoElement): Promise<RawObjectDetection[]>`
  - `dispose(): void`
- **6DoF Adapter Contract (`ObjectTrackingAdapter`):**
  - `initialize(targets: ObjectTrackingTargetDescriptor[]): Promise<void>`
  - `getLatestPoses(): TrackedObjectPose[]`
  - `dispose(): void`
- **Temporal Tracker (`MultiObjectTracker`):**
  - Input: `RawObjectDetection[]` or raw `TrackedObjectPose[]` + timestamp.
  - Output: Stabilized `TrackedObject[]` with persistent `trackId`, `className`, `confidence`, `bbox` (normalized `0..1`), `poseMode` (`'2d-bbox-projected' | '6dof-neural'`), optional smoothed 6DoF `[position, quaternion]`, and `state` (`'tracking' | 'lost'`).

## 5. Custom Object Registration (`apps/web/src/modules/custom-object/`)
- **Input:** User-uploaded `.glb`/`.gltf` file (validated for extension, size `<= 25 MB`, and binary/JSON magic signature) OR custom object metadata / WebAR.rocks `.json` target descriptor.
- **Output:** `RegisteredCustomModel` (validated object URL + bounding-box normalization metadata) and/or `CustomObjectMetadata` consumable by `info-overlay` and `object-tracking`.

## 6. Information Overlay (`apps/web/src/modules/info-overlay/`)
- **Input:** Recognized `className` or custom `targetId` + live `TrackedObject` stream.
- **Output:** `ObjectInfoEntry` (`id`, `displayName`, `category`, `summary`, `specs`, `trackabilityNote`, `recommendedModelId`) rendered as HUD bounding-box callouts or 3D anchored pins.
