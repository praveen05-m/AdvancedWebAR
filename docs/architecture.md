# Architecture Overview

## Goals

Support a unified, honest browser-based WebAR platform built with **React + TypeScript + Vite + React Three Fiber (R3F) + Three.js**, maintaining strict separation between tracking backends, rendering, custom asset registration, and spatial information overlays.

## System Architecture Diagram

```mermaid
flowchart LR
    subgraph UI["UI Shell (apps/web/src/ui)"]
        MS["ModeSelector\n(Model AR | World AR | Object Tracking)"]
        DP["CapabilityDebugPanel\n(WebXR, hit-test, anchors, camera, FPS)"]
        CD["CustomObjectDrawer\n(.glb/.gltf upload + metadata)"]
    end

    subgraph CORE["Core Runtime (apps/web/src/core)"]
        CAP["capabilities.ts\nHonest Feature Detection"]
        XR["xrSession.ts\nWebXR immersive-ar + hit-test + XRAnchor"]
    end

    subgraph MODULES["Isolated Feature Modules (apps/web/src/modules)"]
        MAR["model-ar/\nCamera WebXR Placement +\nNon-AR 3D Preview Stage"]
        WAR["world-tracking/\nSurface Reticle + Persistent\nXRAnchor Management"]
        OT["object-tracking/\nCOCO-SSD NN Detector +\nIoU/EMA Tracker +\nIsolated WebAR.rocks Adapter"]
        CO["custom-object/\nGLB/GLTF Validator +\nNormalization + Registry"]
        IO["info-overlay/\nObject Info Catalog +\n3D & HUD Callout Overlays"]
    end

    subgraph RENDER["Shared R3F Rendering Layer (apps/web/src/rendering)"]
        CANVAS["ARSceneCanvas\n(WebGL2 + gl.xr)"]
        LIGHT["SceneLighting"]
        PROC["ProceduralModel"]
        GLTF["UploadedGltfModel"]
    end

    UI --> CORE
    UI --> MODULES
    CORE --> MAR
    CORE --> WAR
    CO --> MAR
    CO --> WAR
    CO --> OT
    OT --> IO
    MAR --> RENDER
    WAR --> RENDER
    IO --> RENDER
```

## Core Pillars & Module Boundaries

1. **Model AR (`apps/web/src/modules/model-ar`)**
   - Supports genuine WebXR camera-based model placement when supported by the browser/device, plus model selection, scaling, Y-rotation, removal, custom `.glb`/`.gltf` loading, and attachment to tracked objects.
   - Displays an explicitly labeled **3D Model Preview Stage (Non-AR)** when WebXR is unavailable or inactive — never presenting a desktop preview as real AR.
2. **World AR (`apps/web/src/modules/world-tracking`)**
   - Implements real WebXR `immersive-ar`, `hit-test`, live 3D surface reticle, and persistent session `XRAnchor` tracking (`hitResult.createAnchor()` + per-frame `anchorSpace` pose updates).
   - Displays an explicitly labeled **Non-WebXR Demo Fallback (Not Real World AR)** on unsupported browsers/devices.
3. **Object Tracking + Information (`apps/web/src/modules/object-tracking` & `info-overlay`)**
   - Separates detection (`detectors/`), temporal tracking (`tracker.ts`), isolated external 6DoF adapters (`adapters/webarRocksAdapter.ts`), information data (`info-overlay/catalog.ts`), and rendering (`rendering/`).
   - Uses TensorFlow.js COCO-SSD (validated 80-class pretrained model) for live camera detection + IoU/EMA tracking, and keeps the optional WebAR.rocks.object 6DoF adapter completely isolated.
4. **Custom Object & Model Registration (`apps/web/src/modules/custom-object` + `services/asset-pipeline`)**
   - Validates and normalizes client-side `.glb`/`.gltf` uploads for immediate placement in Model AR / World AR / Object Attachment, and allows registering custom object metadata records and WebAR.rocks target descriptors.
   - Heavy offline neural training remains strictly outside `apps/web` and outside Git.

## Network & Mobile Delivery

- **Local Development:** `https://localhost:5173` (or `http://localhost:5173`)
- **Same Wi-Fi LAN:** `https://<PC-LAN-IP>:5173` (`vite --mode https`, bound to `0.0.0.0:5173`)
- **Remote Public HTTPS:** Cloudflare Quick Tunnel (`cloudflared tunnel --url https://localhost:5173 --no-tls-verify`) with Vite `allowedHosts: ['.trycloudflare.com']` and `fs.strict: true`.
