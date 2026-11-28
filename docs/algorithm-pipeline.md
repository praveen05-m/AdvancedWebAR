# Object Detection & 3D Tracking Algorithm Pipeline

This document explains the end-to-end computer-vision, WebXR, and 3D rendering pipeline behind **AdvancedWebAR**. Every stage explicitly separates **Verified Implementation Details** (code implemented and tested inside `apps/web`) from **Theoretical Reference / Closed-Source Runtime Internals** (such as ARCore's internal VIO/SLAM or WebAR.rocks.object's compiled neural runtime).

---

## 1. End-to-End Pipeline Architecture

```mermaid
flowchart TD
    CAM["Camera / XR Frame Source\n(getUserMedia Video Frame OR WebXR XRFrame)"] --> BRANCH{Active AR Mode}

    BRANCH -->|"World AR / Camera Model AR"| XR_CHK["Capability & Secure Context Gate\n(window.isSecureContext + navigator.xr)"]
    XR_CHK -->|"Supported (Android Chrome + ARCore)"| XR_VIO["Device VIO / SLAM Runtime\n(Closed-Source ARCore / WebXR)"]
    XR_VIO --> HT["WebXR Hit-Test Raycast\n(xrFrame.getHitTestResults)"]
    HT --> ANCH["Persistent Session Anchors\n(XRAnchor / anchorSpace Pose)"]
    XR_CHK -->|"Unsupported (Desktop / iOS Safari)"| FALLBACK["Explicitly Labeled Non-AR Fallback\n(Virtual R3F Preview Stage)"]

    BRANCH -->|"Object Tracking"| DET_CHOICE{Selected Detector Backend}
    DET_CHOICE -->|"Verified Browser NN"| COCO["TensorFlow.js COCO-SSD\n(MobileNetV2-SSD, 80 COCO Classes)"]
    DET_CHOICE -->|"Isolated Optional 6DoF Adapter"| ROCKS["WebAR.rocks.object Adapter\n(User-Supplied Runtime + Trained JSON)"]

    COCO --> TRK2D["Multi-Object IoU Tracker + EMA Smoothing\n(2D BBox + Camera-Plane Projection — NOT 6DoF)"]
    ROCKS --> TRK6D["6DoF Pose Filter\n(EMA Position + Quaternion SLERP)"]

    TRK2D --> REG["Information & Custom Object Registry\n(Catalog + Custom Metadata + GLB Attachment)"]
    TRK6D --> REG
    ANCH --> RENDER["Shared R3F + Three.js Rendering Layer\n(ARSceneCanvas, ProceduralModel, GLTFModel)"]
    FALLBACK --> RENDER
    REG --> OVERLAY["3D & HUD Information Overlay\n(Object Name, Category, Specs, Confidence)"]
    REG --> RENDER
```

---

## 2. Stage-by-Stage Technical Breakdown

### Stage 2.1 — Frame Acquisition & Camera Model

- **Verified Implementation (`apps/web/src/core/`):**
  - **WebXR path (`xrSession.ts`):** When `navigator.xr.isSessionSupported('immersive-ar')` succeeds, Three.js (`gl.xr.setSession(session)`) binds the WebXR framebuffer directly and provides per-frame camera projection matrices and viewer/world poses inside R3F's `useFrame((_, __, xrFrame) => ...)`.
  - **Camera-stream path (`modules/object-tracking/cameraStream.ts`):** Acquires the rear camera via `navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false })` into an HTML `<video>` element (`playsInline`, `muted`) for browser-side neural network inference.
- **Theoretical Reference (Pinhole Camera Projection):**
  A calibrated camera maps a 3D point $X_c = [X, Y, Z]^T$ in camera coordinates to 2D image pixels $u = [u_x, u_y]^T$ via the intrinsic matrix $K$:
  $$
  s \begin{bmatrix} u_x \\ u_y \\ 1 \end{bmatrix} =
  \begin{bmatrix} f_x & 0 & c_x \\ 0 & f_y & c_y \\ 0 & 0 & 1 \end{bmatrix}
  \begin{bmatrix} X \\ Y \\ Z \end{bmatrix}
  $$
  where $(f_x, f_y)$ are focal lengths in pixels and $(c_x, c_y)$ is the principal point. In WebXR, the device runtime supplies the exact calibrated projection matrix automatically; in plain `getUserMedia`, exact focal length is not guaranteed across mobile browsers unless estimated or calibrated.

---

### Stage 2.2 — Neural-Network Object Detection

- **Verified Implementation (`apps/web/src/modules/object-tracking/detectors/cocoSsdDetector.ts`):**
  - Uses `@tensorflow/tfjs` (WebGL backend with automatic CPU fallback) and `@tensorflow-models/coco-ssd` (`lite_mobilenet_v2` backbone, lazy-loaded only when the user starts Object Tracking).
  - **How Single Shot MultiBox Detector (SSD) works:**
    1. Input video frame is resized and normalized into a 4D tensor (`[1, H, W, 3]`).
    2. **MobileNetV2 backbone** extracts multi-scale spatial feature maps using inverted residual blocks and depthwise-separable convolutions (low latency on mobile GPUs).
    3. **Multi-scale detection heads** predict class probabilities and bounding-box offsets relative to predefined anchor boxes at multiple feature-map resolutions.
    4. **Confidence thresholding** filters weak candidates (configurable minimum score, default `0.50`).
    5. **Non-Maximum Suppression (NMS)** removes overlapping duplicate boxes for the same object class.
  - **Honest Scope Boundary:** COCO-SSD detects only the 80 pretrained COCO categories (e.g., `cup`, `bottle`, `cell phone`, `laptop`, `keyboard`, `mouse`, `book`, `chair`, `potted plant`, `clock`, `backpack`). It **cannot** recognize arbitrary custom industrial/proprietary parts unless a dedicated detector or 6DoF model is trained offline.

- **Isolated Optional 6DoF Neural Detector (`apps/web/src/modules/object-tracking/adapters/webarRocksAdapter.ts`):**
  - **Verified Interface:** Provides an isolated adapter implementing `ObjectTrackingAdapter` that connects to a user-provided `WEBARROCKSOBJECT` runtime and trained neural-network `.json` file without coupling or copying third-party source code or weights into `AdvancedWebAR`.
  - **Undocumented / Closed-Source Internals:** The compiled shader/WebGL neural-network weights and internal training architecture of `WebAR.rocks.object` are proprietary/closed-source and are **not** inspected or claimed as verified internals here. Conceptually, monocular neural 6DoF object detectors regress 2D image projections of canonical 3D object keypoints (or bounding-box corners) per frame and pass them to a geometric PnP solver.

---

### Stage 2.3 — Feature Points & Descriptors (Classical vs. Learned)

> **Status Classification:** *Reference Theory & Offline Asset-Pipeline Context* (not executed as a custom classical feature-matching loop inside `apps/web` Phase 1–2; WebXR delegates feature tracking to the OS AR runtime).

In classical visual tracking and Visual-Inertial Odometry (VIO):
1. **Keypoint Detection:** Salient corners or blobs invariant to illumination/scale are detected (e.g., FAST corners, ORB oriented FAST, SIFT Difference-of-Gaussians).
2. **Descriptor Extraction:** Local image patches around each keypoint are encoded into compact vectors (e.g., 256-bit binary rBRIEF in ORB, 128-D gradient histograms in SIFT, or learned descriptors such as SuperPoint).
3. **Feature Matching & Outlier Rejection:** Descriptors from the live frame are matched against a 3D reference map/keyframes (Hamming or L2 distance + Lowe's ratio test), followed by geometric verification (RANSAC Fundamental/Essential matrix or PnP) to reject false matches.

---

### Stage 2.4 — Pose Estimation (World 6DoF, Object 6DoF, and 2D Projection)

#### Mathematical Formulation (Perspective-n-Point — PnP)
Given $N \ge 4$ correspondences between known 3D model points $X_i \in \mathbb{R}^3$ and observed 2D image points $u_i \in \mathbb{R}^2$, 6DoF pose estimation recovers rotation $R \in SO(3)$ and translation $t \in \mathbb{R}^3$ by minimizing reprojection error:
$$
\min_{R, t} \sum_{i=1}^{N} \left\| u_i - \pi\big(K (R X_i + t)\big) \right\|_2^2
$$
Typically solved with **EPnP + RANSAC** for outlier robustness, then refined via **Levenberg-Marquardt** non-linear optimization.

#### Verified Pose Modes in `AdvancedWebAR`
`AdvancedWebAR` strictly labels every pose by its actual provenance so 2D detections are never misrepresented as 6DoF:

| Pose Mode (`poseMode`) | Backend | Real 6DoF? | What Is Actually Computed |
| :--- | :--- | :---: | :--- |
| `webxr-anchor` | WebXR `immersive-ar` + `hit-test` + `XRAnchor` | **Yes (World 6DoF)** | Device ARCore VIO/SLAM world pose updated per `XRFrame` from `anchor.anchorSpace`. |
| `webxr-hit-test` | WebXR `immersive-ar` + `hit-test` (no `anchors`) | **Yes (Static World Pose)** | Instantaneous surface intersection matrix `hitPose.transform.matrix` decomposed to `[pos, quat]`. |
| `6dof-neural` | Isolated `WebARRocksObjectAdapter` (when user loads runtime + trained model) | **Yes (Object 6DoF)** | Adapter-reported `[position, quaternion]` filtered by EMA + SLERP. |
| `2d-bbox-projected` | Pretrained Browser COCO-SSD (`@tensorflow-models/coco-ssd`) | **No (2D + Heuristic Depth)** | Real 2D bounding box `[x, y, w, h]` stabilized across frames; projected to a camera-relative overlay plane only. Explicitly labeled `2D NN Detection (Not 6DoF)`. |

---

### Stage 2.5 — Temporal Tracking & Smoothing

- **Verified Implementation (`apps/web/src/modules/object-tracking/tracker.ts`):**
  1. **Cross-Frame Data Association:** Matches incoming frame detections to existing tracks of the same class using **Intersection over Union (IoU)** greedy matching (threshold `iouThreshold = 0.30`):
     $$
     \text{IoU}(A, B) = \frac{\text{Area}(A \cap B)}{\text{Area}(A \cup B)}
     $$
  2. **Track State Machine:**
     - `searching`: Detector active, no confirmed tracks yet.
     - `tracking`: Track matched within recent frames; maintains a stable `trackId` across frames.
     - `lost`: Track missed for $1 \le m \le M_{\text{grace}}$ frames (retains last smoothed state briefly to avoid flicker, then pruned once $m > M_{\text{grace}}$).
  3. **Noise Filtering:**
     - **2D Bounding Box & 3D Position EMA:**
       $$
       \hat{p}_t = \alpha \, p_t + (1 - \alpha) \, \hat{p}_{t-1}, \quad \alpha \in (0, 1]
       $$
     - **6DoF Orientation Smoothing (Quaternion SLERP):** Interpolates unit quaternions along the shortest geodesic arc on $S^3$ (handling double-cover sign flip $q \cdot q_{\text{prev}} < 0$) to prevent rotational jitter and gimbal lock.
- **Theoretical Reference (Future High-Rate Tracking):** Optical flow (pyramidal Lucas-Kanade) or a Constant-Velocity Kalman Filter / One-Euro Filter can predict inter-frame motion between slower NN inference ticks (e.g., running NN at 10–15 Hz while rendering at 60 Hz).

---

### Stage 2.6 — Rendering & 3D Information Overlay

- **Verified Implementation (`apps/web/src/rendering/` & `apps/web/src/modules/info-overlay/`):**
  - **Shared R3F Rendering Surface (`ARSceneCanvas.tsx`):** One Three.js WebGL2 renderer (`alpha: true`, `antialias: true`, `gl.xr.enabled = true`) serves Model AR, World AR, and 6DoF Object Tracking without rewriting scene components.
  - **Custom 3D Model Normalization (`src/modules/custom-object/gltfLoader.ts`):** Validates `.glb` magic header (`0x46546C67` / `"glTF"`) and `.gltf` JSON structure, loads via `GLTFLoader`, computes `THREE.Box3`, centers X/Z, rests the minimum Y flush at `y = 0`, and normalizes max dimension to a consistent `0.45 m` AR scale.
  - **Decoupled Information Overlay (`src/modules/info-overlay/`):** Maps recognized class keys or custom target IDs to structured cards (`displayName`, `category`, `summary`, `specs`, `trackabilityNote`), rendered cleanly over detected bounding boxes or anchored in 3D space.

---

## 3. Sequence Diagram — Runtime Frame Loop

```mermaid
sequenceDiagram
    participant User
    participant UI as Mobile HUD / DOM Overlay
    participant Core as Capability & XR Session Core
    participant Track as World / Object Tracking Module
    participant Render as R3F + Three.js Canvas

    User->>UI: Select AR Mode (Model AR / World AR / Object Tracking)
    UI->>Core: detectCapabilities()
    Core-->>UI: SecureContext, WebGL2, WebXR, hit-test, anchors, camera

    alt WebXR immersive-ar Supported & Started
        User->>UI: Tap "Start WebXR AR"
        UI->>Core: startWorldXRSession(gl, overlayRoot)
        Core->>Render: gl.xr.setSession(session), clearAlpha = 0
        loop Every XRFrame (60Hz)
            Render->>Track: useFrame(state, delta, xrFrame)
            Track->>Track: getHitTestResults() -> update Reticle
            Track->>Track: getPose(anchor.anchorSpace) -> update XRAnchors
        end
        User->>UI: Tap Screen (XR select)
        Track->>Core: hitResult.createAnchor() (if supported)
        Render-->>User: Persistent 3D Model on Real Surface
    else Object Tracking Started (Live Camera)
        User->>UI: Tap "Start Camera Detection"
        Track->>Track: getUserMedia(environment) + Lazy-load COCO-SSD
        loop Inference Loop
            Track->>Track: NN detect(video) -> IoU match -> EMA smooth
            Track-->>UI: TrackedObject[] + InfoOverlay metadata
        end
    end
```

---

## 4. Verification Audit Table — Verified vs. Theoretical / External

| Component | Classification | Source in Repo | Notes |
| :--- | :--- | :--- | :--- |
| Browser/WebXR/Camera Capability Detection | **Verified Implementation** | `apps/web/src/core/capabilities.ts` | Tested via Vitest + live browser |
| WebXR `immersive-ar` + `hit-test` + `XRAnchor` | **Verified Implementation** | `apps/web/src/core/xrSession.ts`, `src/modules/world-tracking/` | Unit-tested with XR mocks; real ARCore hardware required for physical verification |
| R3F Model AR (Camera WebXR + Non-AR Stage + GLB) | **Verified Implementation** | `apps/web/src/modules/model-ar/`, `src/rendering/` | Verified live in browser + automated tests |
| Browser NN Detection (COCO-SSD / TF.js) | **Verified Implementation** | `apps/web/src/modules/object-tracking/detectors/cocoSsdDetector.ts` | Pretrained 80-class COCO vocabulary only |
| Multi-Object IoU Tracker + EMA + Quaternion SLERP | **Verified Implementation** | `apps/web/src/modules/object-tracking/tracker.ts` | Fully unit-tested in `apps/web/tests/` |
| Custom Object & GLB Validator / Registry | **Verified Implementation** | `apps/web/src/modules/custom-object/` | Fully unit-tested in `apps/web/tests/` |
| Information Overlay Catalog & UI | **Verified Implementation** | `apps/web/src/modules/info-overlay/` | Fully unit-tested in `apps/web/tests/` |
| Isolated WebAR.rocks.object 6DoF Adapter | **Verified Interface / External Runtime** | `apps/web/src/modules/object-tracking/adapters/webarRocksAdapter.ts` | Requires user-supplied external runtime & trained `.json` model; internals are closed-source |
| ARCore / ARKit Internal VIO & Plane Meshing | **External Closed-Source Runtime** | Accessed via standard WebXR API | OS-level SLAM internals are undocumented |
| Classical ORB/SIFT/EPnP + EKF Tracking | **Theoretical Reference Only** | Documented in Section 2.3–2.5 | Not executed as a custom JS SLAM loop |
