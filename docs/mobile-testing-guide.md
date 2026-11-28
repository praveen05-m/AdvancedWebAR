# Mobile & Network Testing Guide

This guide covers end-to-end verification of **AdvancedWebAR** across local development, same-Wi-Fi LAN HTTPS, and remote public HTTPS via Cloudflare Quick Tunnel.

---

## 1. Environment Matrix

| Access Method | Command | Typical URL | WebXR / Camera Ready? |
| :--- | :--- | :--- | :--- |
| Localhost (PC) | `npm --prefix apps/web run dev` | `http://localhost:5173/` | Secure Context = Yes (Desktop browsers usually lack `immersive-ar`) |
| Same-Wi-Fi LAN (HTTPS) | `npm --prefix apps/web run dev:https` | `https://<PC-LAN-IP>:5173/` | Secure Context = Yes (requires accepting self-signed dev cert once) |
| Android USB (`adb reverse`) | `adb reverse tcp:5173 tcp:5173` + `npm --prefix apps/web run dev` | `http://localhost:5173/` (on phone) | Secure Context = Yes (no cert prompt; best for local ARCore debugging) |
| Remote Public HTTPS (Different City) | `npm --prefix apps/web run dev:https` + `cloudflared tunnel --url https://localhost:5173 --no-tls-verify` | `https://<random>.trycloudflare.com` | **Secure Context = Yes (trusted public HTTPS cert, zero warnings)** |

---

## 2. Device & Browser Compatibility Matrix

| Device / Browser | Model AR (3D Stage) | Model AR (Camera WebXR) | World AR (WebXR Hit-Test + Anchors) | Object Tracking (Camera + COCO-SSD) |
| :--- | :---: | :---: | :---: | :---: |
| **Android Chrome + ARCore** (HTTPS) | Supported | **Supported** | **Supported** | **Supported** |
| **Android Chrome (No ARCore)** (HTTPS) | Supported | Fallback Preview | Non-WebXR Fallback | **Supported** |
| **iOS Safari 15+** (HTTPS) | Supported | Fallback Preview (WebKit lacks WebXR) | Non-WebXR Fallback | **Supported** (via `getUserMedia` + TF.js) |
| **Desktop Chrome / Edge / Firefox** | Supported | Fallback Preview | Non-WebXR Fallback | **Supported** (with webcam) |

---

## 3. Acceptance Test Checklist (Real Mobile Device)

### A. Connectivity & Capabilities
- [ ] Open the HTTPS URL (`https://<LAN-IP>:5173` or `https://<tunnel>.trycloudflare.com`).
- [ ] Open **Capabilities** panel:
  - `Secure Context`: `Yes (HTTPS / localhost)`
  - `WebGL 2`: `Available`
  - Tap **Test Camera Permission** → grants camera access and releases stream cleanly.

### B. Model AR
- [ ] Verify initial non-AR stage is clearly labeled **3D MODEL PREVIEW STAGE (NON-AR)** — never mislabeled as real AR.
- [ ] Select presets (*Survey Beacon*, *Modular Pavilion*, *Calibration Rig*), place, scale, rotate, and delete models.
- [ ] Open **Custom Assets**, upload a valid `.glb` file, confirm validation passes, and place the uploaded 3D model on the stage.
- [ ] On ARCore Android Chrome: tap **Place Model in Real Camera AR (WebXR)**, aim at a table/floor, tap to place a real-world model, adjust **Scale** and **Rotate Y**, and remove/exit cleanly.

### C. World AR
- [ ] Switch to **World AR**.
- [ ] On ARCore Android Chrome:
  - `immersive-ar` shows `Supported`.
  - Tap **Start Real WebXR World AR**.
  - Confirm status badge reads **`REAL WEBXR — HIT-TEST LIVE`** (and check whether `anchors` reports `Confirmed (XRAnchor)` or `Static Hit-Test Pose`).
  - Move phone slowly over a textured flat surface → green/white 3D reticle locks onto the surface.
  - Place 2–3 models at different spots, walk 1–2 meters laterally, and verify anchors remain locked to physical surfaces.
  - Test selecting an anchor, scaling/rotating it, clearing anchors, and exiting WebXR cleanly.
- [ ] On iOS Safari or Desktop:
  - Confirm button is disabled (`WebXR World AR Unavailable`) and badge explicitly states **`NON-WEBXR DEMO FALLBACK — NOT REAL WORLD AR`**.

### D. Object Tracking + Information Overlay
- [ ] Switch to **Object Tracking**.
- [ ] Tap **Start Live Camera Detection (COCO-SSD)**.
- [ ] Confirm model downloads/initializes (status indicator shows loading progress, then live FPS & inference latency).
- [ ] Point the rear camera at supported COCO objects (e.g., `cup`, `bottle`, `cell phone`, `laptop`, `keyboard`, `book`, `chair`).
- [ ] Verify:
  - Live bounding box tracks the object with a stable Track ID (`trk-1`), smoothed coordinates, and confidence score.
  - Information overlay displays **object name, category, summary, and key specs**.
  - Banner honestly states **`2D NN DETECTION + SMOOTHED OVERLAY (NOT 6DOF)`** for COCO-SSD.
  - Pointing at an unsupported/unknown object does **not** hallucinate fake tracking.
- [ ] Test **Attach 3D Model** to a tracked object and **Register Custom Object Metadata** (mapping custom name/category/specs to a supported class or registering an isolated WebAR.rocks `.json` descriptor).
- [ ] Stop camera tracking and verify the browser camera indicator turns off (all `MediaStreamTrack`s stopped).

---

## 4. Troubleshooting Common Issues
- **Phone cannot reach LAN IP (`192.168.1.x:5173`):** Allow inbound TCP port `5173` in Windows Defender Firewall (Private profile) and confirm phone & PC are not on client-isolated guest Wi-Fi.
- **Self-signed cert blocks WebXR on some Android devices:** Use the Cloudflare Quick Tunnel HTTPS URL (valid public certificate) or `adb reverse tcp:5173 tcp:5173` (`http://localhost:5173/`).
- **Reticle never appears in World AR:** Avoid blank white/glossy surfaces or dim lighting; move phone in a gentle figure-8 motion over a textured table/floor so ARCore initializes planes.
- **High latency in Object Tracking:** Close background browser tabs; COCO-SSD uses WebGL acceleration when available and reports live `ms/frame` latency in the Capabilities/Tracking telemetry panel.
