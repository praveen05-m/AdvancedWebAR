import { useCallback, useEffect, useRef, useState } from 'react';
import type * as THREE from 'three';
import {
  checkCameraAccessNow,
  detectCapabilities,
} from '../core/capabilities';
import {
  startWorldXRSession,
  type ActiveWorldXRHandle,
} from '../core/xrSession';
import {
  CustomObjectDrawer,
  revokeCustomModelAsset,
  type CustomObjectRegistration,
} from '../modules/custom-object';
import { InfoOverlay3DLayer, InfoOverlayHUD } from '../modules/info-overlay';
import { ModelARControls, ModelARScene } from '../modules/model-ar';
import {
  CocoSsdDetector,
  MultiObjectTracker,
  ObjectTrackingControls,
  WebARRocksObjectAdapter,
  type ObjectTrackingTelemetry,
  type TrackedObject,
} from '../modules/object-tracking';
import {
  WorldARControls,
  WorldARScene,
  type HitPoseSnapshot,
} from '../modules/world-tracking';
import { ARSceneCanvas } from '../rendering/ARSceneCanvas';
import type {
  ARMode,
  CapabilityReport,
  CustomModelAsset,
  ModelAssetId,
  ModelInteractionMode,
  PlacedModelInstance,
  Vec3Tuple,
  WebXRSessionPurpose,
  WebXRSessionState,
} from '../shared/types';
import { CapabilityDebugPanel } from './CapabilityDebugPanel';
import { ModeSelector } from './ModeSelector';

const INITIAL_CAPABILITIES: CapabilityReport = {
  isSecureContext: false,
  origin: '',
  hasWebGL2: false,
  hasNavigatorXR: false,
  immersiveAr: 'checking',
  hitTestApiAvailable: false,
  hitTestStatus: 'checking',
  anchorsApiAvailable: false,
  anchorsStatus: 'checking',
  domOverlayStatus: 'unknown',
  cameraPermission: 'checking',
  cameraDetail: 'Inspecting browser capabilities...',
  isMobileDevice: false,
  userAgent: '',
  checkedAt: '--:--:--',
};

const INITIAL_TELEMETRY: ObjectTrackingTelemetry = {
  isRunning: false,
  isLoadingModel: false,
  runtimeBackend: 'none',
  inferenceMs: 0,
  fps: 0,
  activeTracks: 0,
  errorMessage: null,
};

function createInitialModelStage(): PlacedModelInstance[] {
  return [
    {
      id: 'initial-beacon',
      assetId: 'beacon',
      position: [0, 0, 0],
      rotationY: 0,
      scale: 1,
      source: 'model-stage-preview',
      createdAt: Date.now(),
    },
  ];
}

function nextId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function App() {
  const [mode, setMode] = useState<ARMode>('model-ar');
  const [isDebugOpen, setIsDebugOpen] = useState(true);
  const [isCustomDrawerOpen, setIsCustomDrawerOpen] = useState(false);
  const [capabilities, setCapabilities] =
    useState<CapabilityReport>(INITIAL_CAPABILITIES);
  const [isCheckingCamera, setIsCheckingCamera] = useState(false);

  // Shared custom assets & object metadata registrations
  const [customModels, setCustomModels] = useState<CustomModelAsset[]>([]);
  const [customRegistrations, setCustomRegistrations] = useState<
    CustomObjectRegistration[]
  >([]);

  // Model AR state
  const [modelAssetId, setModelAssetId] = useState<ModelAssetId>('beacon');
  const [modelInteractionMode, setModelInteractionMode] =
    useState<ModelInteractionMode>('place');
  const [stageModels, setStageModels] = useState<PlacedModelInstance[]>(
    createInitialModelStage,
  );
  const [xrModelInstances, setXrModelInstances] = useState<
    PlacedModelInstance[]
  >([]);
  const [selectedModelId, setSelectedModelId] = useState<string | null>(
    'initial-beacon',
  );
  const [autoSpin, setAutoSpin] = useState(false);

  // World AR state
  const [worldAssetId, setWorldAssetId] = useState<ModelAssetId>('beacon');
  const [xrSessionState, setXrSessionState] =
    useState<WebXRSessionState>('idle');
  const [xrSessionPurpose, setXrSessionPurpose] =
    useState<WebXRSessionPurpose | null>(null);
  const [xrSessionMessage, setXrSessionMessage] = useState('');
  const [hitDetected, setHitDetected] = useState(false);
  const [xrAnchors, setXrAnchors] = useState<PlacedModelInstance[]>([]);
  const [selectedAnchorId, setSelectedAnchorId] = useState<string | null>(null);
  const [fallbackModels, setFallbackModels] = useState<PlacedModelInstance[]>(
    [],
  );

  // Object Tracking state
  const [attachAssetId, setAttachAssetId] = useState<ModelAssetId>('beacon');
  const [trackedObjects, setTrackedObjects] = useState<TrackedObject[]>([]);
  const [selectedTrackId, setSelectedTrackId] = useState<string | null>(null);
  const [attachedModelsByTrack, setAttachedModelsByTrack] = useState<
    Record<string, ModelAssetId>
  >({});
  const [trackingTelemetry, setTrackingTelemetry] =
    useState<ObjectTrackingTelemetry>(INITIAL_TELEMETRY);
  const [webarRocksStatus, setWebarRocksStatus] = useState(
    'Isolated 6DoF adapter ready (not configured — provide external runtime & trained .json model URL to activate).',
  );

  // Shared renderer, WebXR, and camera tracking refs
  const glRef = useRef<THREE.WebGLRenderer | null>(null);
  const overlayRootRef = useRef<HTMLDivElement | null>(null);
  const xrHandleRef = useRef<ActiveWorldXRHandle | null>(null);
  const hitTestSourceRef = useRef<XRHitTestSource | null>(null);
  const anchorsMapRef = useRef<Map<string, XRAnchor>>(new Map());
  const latestHitPoseRef = useRef<HitPoseSnapshot | null>(null);

  const customModelsRef = useRef<CustomModelAsset[]>(customModels);
  const modelAssetRef = useRef<ModelAssetId>(modelAssetId);
  const worldAssetRef = useRef<ModelAssetId>(worldAssetId);
  const xrPurposeRef = useRef<WebXRSessionPurpose | null>(xrSessionPurpose);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const detectorRef = useRef<CocoSsdDetector | null>(null);
  const trackerRef = useRef<MultiObjectTracker>(new MultiObjectTracker());
  const webarRocksAdapterRef = useRef<WebARRocksObjectAdapter>(
    new WebARRocksObjectAdapter(),
  );
  const trackingActiveRef = useRef(false);
  const rafIdRef = useRef<number | null>(null);

  useEffect(() => {
    customModelsRef.current = customModels;
  }, [customModels]);

  useEffect(() => {
    modelAssetRef.current = modelAssetId;
  }, [modelAssetId]);

  useEffect(() => {
    worldAssetRef.current = worldAssetId;
  }, [worldAssetId]);

  useEffect(() => {
    xrPurposeRef.current = xrSessionPurpose;
  }, [xrSessionPurpose]);

  const resolveCustomModelUrl = useCallback((assetId: ModelAssetId) => {
    return customModelsRef.current.find((m) => m.id === assetId)?.objectUrl;
  }, []);

  const refreshCapabilities = useCallback(async () => {
    const report = await detectCapabilities();
    setCapabilities(report);
  }, []);

  useEffect(() => {
    void refreshCapabilities();
  }, [refreshCapabilities]);

  // Sync isolated WebAR.rocks adapter when custom registrations change
  useEffect(() => {
    const targets = customRegistrations
      .filter((r) => Boolean(r.webarRocksModelUrl))
      .map((r) => ({
        targetId: r.id,
        label: r.displayName,
        modelJsonUrl: r.webarRocksModelUrl,
      }));
    void webarRocksAdapterRef.current.initialize(targets).then(() => {
      setWebarRocksStatus(webarRocksAdapterRef.current.statusMessage);
    });
  }, [customRegistrations]);

  const stopObjectDetection = useCallback(() => {
    trackingActiveRef.current = false;
    if (rafIdRef.current !== null) {
      cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    detectorRef.current?.dispose();
    detectorRef.current = null;
    trackerRef.current.reset();
    setTrackedObjects([]);
    setSelectedTrackId(null);
    setAttachedModelsByTrack({});
    setTrackingTelemetry(INITIAL_TELEMETRY);
  }, []);

  useEffect(() => {
    const modelsAtUnmount = customModelsRef;
    const rocksAdapter = webarRocksAdapterRef.current;
    return () => {
      stopObjectDetection();
      void xrHandleRef.current?.end();
      rocksAdapter.dispose();
      modelsAtUnmount.current.forEach(revokeCustomModelAsset);
    };
  }, [stopObjectDetection]);

  const handleModeChange = useCallback(
    (nextMode: ARMode) => {
      if (nextMode !== 'object-tracking' && trackingActiveRef.current) {
        stopObjectDetection();
      }
      setMode(nextMode);
    },
    [stopObjectDetection],
  );

  const isWebXRActive =
    xrSessionState === 'active-hit-test' ||
    xrSessionState === 'active-no-hit-test';

  const handleTestCamera = useCallback(async () => {
    setIsCheckingCamera(true);
    try {
      const result = await checkCameraAccessNow();
      setCapabilities((prev) => ({
        ...prev,
        cameraPermission: result.state,
        cameraDetail: result.detail,
        checkedAt: new Date().toLocaleTimeString(),
      }));
    } finally {
      setIsCheckingCamera(false);
    }
  }, []);

  // Custom asset handlers
  const handleAddCustomModel = useCallback((asset: CustomModelAsset) => {
    setCustomModels((prev) => [...prev, asset]);
    setModelAssetId(asset.id);
    setWorldAssetId(asset.id);
    setAttachAssetId(asset.id);
  }, []);

  const handleRemoveCustomModel = useCallback((assetId: string) => {
    setCustomModels((prev) => {
      const target = prev.find((m) => m.id === assetId);
      if (target) revokeCustomModelAsset(target);
      return prev.filter((m) => m.id !== assetId);
    });
    setModelAssetId((curr) => (curr === assetId ? 'beacon' : curr));
    setWorldAssetId((curr) => (curr === assetId ? 'beacon' : curr));
    setAttachAssetId((curr) => (curr === assetId ? 'beacon' : curr));
  }, []);

  // Model AR handlers
  const handleStagePlaceAtPoint = useCallback(
    (point: Vec3Tuple) => {
      const created: PlacedModelInstance = {
        id: nextId('model'),
        assetId: modelAssetId,
        customModelUrl: resolveCustomModelUrl(modelAssetId),
        position: point,
        rotationY: 0,
        scale: 1,
        source: 'model-stage-preview',
        createdAt: Date.now(),
      };
      setStageModels((prev) => [...prev, created]);
      setSelectedModelId(created.id);
    },
    [modelAssetId, resolveCustomModelUrl],
  );

  const handleUpdateSelectedModel = useCallback(
    (patch: Partial<Pick<PlacedModelInstance, 'rotationY' | 'scale'>>) => {
      if (!selectedModelId) return;
      if (isWebXRActive && xrSessionPurpose === 'model-ar') {
        setXrModelInstances((prev) =>
          prev.map((item) =>
            item.id === selectedModelId ? { ...item, ...patch } : item,
          ),
        );
      } else {
        setStageModels((prev) =>
          prev.map((item) =>
            item.id === selectedModelId ? { ...item, ...patch } : item,
          ),
        );
      }
    },
    [selectedModelId, isWebXRActive, xrSessionPurpose],
  );

  const handleDeleteSelectedModel = useCallback(() => {
    if (!selectedModelId) return;
    if (isWebXRActive && xrSessionPurpose === 'model-ar') {
      setXrModelInstances((prev) =>
        prev.filter((item) => item.id !== selectedModelId),
      );
    } else {
      setStageModels((prev) =>
        prev.filter((item) => item.id !== selectedModelId),
      );
    }
    setSelectedModelId(null);
  }, [selectedModelId, isWebXRActive, xrSessionPurpose]);

  const handleResetModelStage = useCallback(() => {
    const fresh = createInitialModelStage();
    setStageModels(fresh);
    setSelectedModelId(fresh[0].id);
    setAutoSpin(false);
  }, []);

  // Shared WebXR placement callback for both Model AR (camera WebXR) & World AR (persistent XRAnchors)
  const handlePlaceAtReticle = useCallback(async () => {
    const pose = latestHitPoseRef.current;
    if (!pose) {
      return;
    }

    const purpose = xrPurposeRef.current;
    const handle = xrHandleRef.current;

    if (purpose === 'model-ar') {
      const assetId = modelAssetRef.current;
      const placed: PlacedModelInstance = {
        id: nextId('xr-model'),
        assetId,
        customModelUrl: resolveCustomModelUrl(assetId),
        position: pose.position,
        rotationY: 0,
        quaternion: pose.quaternion,
        scale: 0.85,
        source: 'webxr-model-ar',
        createdAt: Date.now(),
      };
      setXrModelInstances((prev) => [...prev, placed]);
      setSelectedModelId(placed.id);
      return;
    }

    // World AR: attempt genuine persistent XRAnchor creation if supported
    const assetId = worldAssetRef.current;
    const instanceId = nextId('xr-anchor');
    const createdAnchor = handle
      ? await handle.createPersistentAnchor(instanceId, pose.hitResult)
      : null;

    if (handle) {
      anchorsMapRef.current = handle.anchors;
    }

    const anchorInstance: PlacedModelInstance = {
      id: instanceId,
      assetId,
      customModelUrl: resolveCustomModelUrl(assetId),
      position: pose.position,
      rotationY: 0,
      quaternion: pose.quaternion,
      scale: 0.75,
      source: createdAnchor ? 'webxr-anchor' : 'webxr-hit-test',
      anchorId: createdAnchor ? instanceId : undefined,
      createdAt: Date.now(),
    };
    setXrAnchors((prev) => [...prev, anchorInstance]);
    setSelectedAnchorId(anchorInstance.id);
  }, [resolveCustomModelUrl]);

  const handleStartWebXR = useCallback(
    async (purpose: WebXRSessionPurpose) => {
      const gl = glRef.current;
      if (!gl) {
        setXrSessionState('error');
        setXrSessionMessage('WebGL renderer is not ready yet.');
        return;
      }

      setXrSessionPurpose(purpose);
      xrPurposeRef.current = purpose;

      const handle = await startWorldXRSession({
        purpose,
        gl,
        overlayRoot: overlayRootRef.current,
        onSessionStateChange: (nextState, msg) => {
          setXrSessionState(nextState);
          setXrSessionMessage(msg ?? '');
        },
        onHitTestStatusChange: (nextHitTestStatus) => {
          setCapabilities((prev) => ({
            ...prev,
            hitTestStatus: nextHitTestStatus,
            checkedAt: new Date().toLocaleTimeString(),
          }));
        },
        onAnchorStatusChange: (nextAnchorStatus) => {
          setCapabilities((prev) => ({
            ...prev,
            anchorsStatus: nextAnchorStatus,
            checkedAt: new Date().toLocaleTimeString(),
          }));
        },
        onDomOverlayStatusChange: (nextOverlayStatus) => {
          setCapabilities((prev) => ({
            ...prev,
            domOverlayStatus: nextOverlayStatus,
          }));
        },
        onSelect: () => {
          void handlePlaceAtReticle();
        },
        onEnded: () => {
          xrHandleRef.current = null;
          hitTestSourceRef.current = null;
          anchorsMapRef.current = new Map();
          latestHitPoseRef.current = null;
          setHitDetected(false);
          setXrSessionPurpose(null);
          xrPurposeRef.current = null;
        },
      });

      if (handle) {
        xrHandleRef.current = handle;
        hitTestSourceRef.current = handle.hitTestSource;
        anchorsMapRef.current = handle.anchors;
        setIsDebugOpen(false);
      } else {
        setXrSessionPurpose(null);
        xrPurposeRef.current = null;
      }
    },
    [handlePlaceAtReticle],
  );

  const handleExitWebXR = useCallback(async () => {
    await xrHandleRef.current?.end();
  }, []);

  const handleUpdateSelectedAnchor = useCallback(
    (patch: Partial<Pick<PlacedModelInstance, 'rotationY' | 'scale'>>) => {
      if (!selectedAnchorId) return;
      setXrAnchors((prev) =>
        prev.map((item) =>
          item.id === selectedAnchorId ? { ...item, ...patch } : item,
        ),
      );
    },
    [selectedAnchorId],
  );

  const handleDeleteSelectedAnchor = useCallback(() => {
    if (!selectedAnchorId) return;
    xrHandleRef.current?.deleteAnchor(selectedAnchorId);
    setXrAnchors((prev) => prev.filter((item) => item.id !== selectedAnchorId));
    setSelectedAnchorId(null);
  }, [selectedAnchorId]);

  const handleClearAnchors = useCallback(() => {
    xrHandleRef.current?.clearAnchors();
    setXrAnchors([]);
    setSelectedAnchorId(null);
  }, []);

  const handleFallbackPlaceAtPoint = useCallback(
    (point: Vec3Tuple) => {
      const created: PlacedModelInstance = {
        id: nextId('demo-world'),
        assetId: worldAssetId,
        customModelUrl: resolveCustomModelUrl(worldAssetId),
        position: point,
        rotationY: 0,
        scale: 0.9,
        source: 'world-demo-fallback',
        createdAt: Date.now(),
      };
      setFallbackModels((prev) => [...prev, created]);
    },
    [worldAssetId, resolveCustomModelUrl],
  );

  // Live Object Tracking (getUserMedia + lazy-loaded COCO-SSD + IoU/EMA tracker)
  const handleStartObjectDetection = useCallback(async () => {
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      setTrackingTelemetry({
        ...INITIAL_TELEMETRY,
        errorMessage:
          'Live camera detection requires a secure HTTPS context and browser camera API.',
      });
      return;
    }

    stopObjectDetection();
    setTrackingTelemetry({
      ...INITIAL_TELEMETRY,
      isLoadingModel: true,
    });

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 640 },
          height: { ideal: 480 },
        },
        audio: false,
      });
      mediaStreamRef.current = stream;

      const video = videoRef.current;
      if (video) {
        video.srcObject = stream;
        await video.play();
      }

      const detector = new CocoSsdDetector();
      const { runtimeBackend } = await detector.initialize();
      detectorRef.current = detector;
      trackerRef.current.reset();
      trackingActiveRef.current = true;

      setCapabilities((prev) => ({
        ...prev,
        cameraPermission: 'granted',
        cameraDetail: 'Camera stream active for COCO-SSD object detection.',
        checkedAt: new Date().toLocaleTimeString(),
      }));

      let lastTickTime = performance.now();

      const runFrame = async () => {
        if (!trackingActiveRef.current) return;
        const activeVideo = videoRef.current;
        const activeDetector = detectorRef.current;

        if (
          activeVideo &&
          activeDetector &&
          activeVideo.readyState >= 2 &&
          activeVideo.videoWidth > 0
        ) {
          const t0 = performance.now();
          try {
            const detections = await activeDetector.detect(activeVideo);
            const t1 = performance.now();
            const inferenceMs = Math.round(t1 - t0);
            const deltaMs = Math.max(1, t1 - lastTickTime);
            lastTickTime = t1;
            const fps = Math.min(60, Math.round(1000 / deltaMs));

            const stabilized = trackerRef.current.update2DDetections(
              detections,
              Date.now(),
            );

            // Merge any live 6DoF poses from the isolated WebAR.rocks adapter if configured
            const externalPoses = webarRocksAdapterRef.current.getLatestPoses();
            const merged =
              externalPoses.length > 0
                ? trackerRef.current.update6DoFPoses(externalPoses, Date.now())
                : stabilized;

            if (trackingActiveRef.current) {
              setTrackedObjects(merged);
              setTrackingTelemetry({
                isRunning: true,
                isLoadingModel: false,
                runtimeBackend,
                inferenceMs,
                fps,
                activeTracks: merged.filter((t) => t.state === 'tracking')
                  .length,
                errorMessage: null,
              });
            }
          } catch (err) {
            if (trackingActiveRef.current) {
              setTrackingTelemetry((prev) => ({
                ...prev,
                isLoadingModel: false,
                errorMessage:
                  err instanceof Error
                    ? `Detection frame error: ${err.message}`
                    : 'Detection frame error.',
              }));
            }
          }
        }

        if (trackingActiveRef.current) {
          rafIdRef.current = requestAnimationFrame(() => {
            void runFrame();
          });
        }
      };

      setTrackingTelemetry({
        isRunning: true,
        isLoadingModel: false,
        runtimeBackend,
        inferenceMs: 0,
        fps: 0,
        activeTracks: 0,
        errorMessage: null,
      });

      rafIdRef.current = requestAnimationFrame(() => {
        void runFrame();
      });
    } catch (error) {
      stopObjectDetection();
      const message =
        error instanceof Error
          ? error.message
          : 'Unable to start camera or load COCO-SSD detector.';
      setTrackingTelemetry({
        ...INITIAL_TELEMETRY,
        errorMessage: message,
      });
    }
  }, [stopObjectDetection]);

  const activeModelList =
    isWebXRActive && xrSessionPurpose === 'model-ar'
      ? xrModelInstances
      : stageModels;
  const selectedModel =
    activeModelList.find((item) => item.id === selectedModelId) ?? null;
  const selectedAnchor =
    xrAnchors.find((item) => item.id === selectedAnchorId) ?? null;
  const persistentAnchorCount = xrAnchors.filter(
    (a) => a.source === 'webxr-anchor',
  ).length;

  const isCameraFeedActive =
    mode === 'object-tracking' &&
    (trackingTelemetry.isRunning || trackingTelemetry.isLoadingModel);

  return (
    <div
      className={`app-shell ${isWebXRActive || isCameraFeedActive ? 'xr-active' : ''}`}
    >
      {/* Live Camera Video backdrop used exclusively in Object Tracking mode */}
      <video
        ref={videoRef}
        className={`camera-video-layer ${isCameraFeedActive ? 'visible' : ''}`}
        playsInline
        muted
        autoPlay
      />

      <ARSceneCanvas
        transparentBackground={isWebXRActive || isCameraFeedActive}
        onRendererReady={(gl) => {
          glRef.current = gl;
        }}
      >
        {mode === 'model-ar' && (
          <ModelARScene
            isWebXRActive={isWebXRActive && xrSessionPurpose === 'model-ar'}
            hitTestSource={hitTestSourceRef.current}
            latestHitPoseRef={latestHitPoseRef}
            models={activeModelList}
            selectedModelId={selectedModelId}
            interactionMode={modelInteractionMode}
            autoSpin={autoSpin}
            onSelectModel={setSelectedModelId}
            onPlaceAtPoint={handleStagePlaceAtPoint}
            onHitDetectedChange={setHitDetected}
          />
        )}

        {mode === 'world-ar' && (
          <WorldARScene
            isWebXRActive={isWebXRActive && xrSessionPurpose === 'world-ar'}
            hitTestSource={hitTestSourceRef.current}
            anchorsMapRef={anchorsMapRef}
            latestHitPoseRef={latestHitPoseRef}
            xrAnchors={xrAnchors}
            selectedAnchorId={selectedAnchorId}
            fallbackModels={fallbackModels}
            onSelectAnchor={setSelectedAnchorId}
            onFallbackPlaceAtPoint={handleFallbackPlaceAtPoint}
            onHitDetectedChange={setHitDetected}
          />
        )}

        {mode === 'object-tracking' && (
          <InfoOverlay3DLayer
            tracks={trackedObjects}
            attachedModelsByTrack={attachedModelsByTrack}
            customModels={customModels}
            customRegistrations={customRegistrations}
          />
        )}
      </ARSceneCanvas>

      {/* Live Object Tracking bounding boxes & info cards */}
      {mode === 'object-tracking' && trackedObjects.length > 0 && (
        <InfoOverlayHUD
          tracks={trackedObjects}
          selectedTrackId={selectedTrackId}
          attachedModelsByTrack={attachedModelsByTrack}
          customRegistrations={customRegistrations}
          onSelectTrack={setSelectedTrackId}
          onAttachModelToTrack={(trackId) =>
            setAttachedModelsByTrack((prev) => ({
              ...prev,
              [trackId]: attachAssetId,
            }))
          }
          onDetachModelFromTrack={(trackId) =>
            setAttachedModelsByTrack((prev) => {
              const next = { ...prev };
              delete next[trackId];
              return next;
            })
          }
        />
      )}

      {/* DOM Overlay root for WebXR immersive-ar + standard HUD */}
      <div ref={overlayRootRef} className="hud-overlay">
        <ModeSelector
          mode={mode}
          isWebXRActive={isWebXRActive}
          onChangeMode={handleModeChange}
          isDebugOpen={isDebugOpen}
          onToggleDebug={() => setIsDebugOpen((prev) => !prev)}
        />

        <CapabilityDebugPanel
          isOpen={isDebugOpen}
          mode={mode}
          xrSessionState={xrSessionState}
          capabilities={capabilities}
          trackingTelemetry={trackingTelemetry}
          isCheckingCamera={isCheckingCamera}
          onRecheck={() => void refreshCapabilities()}
          onTestCamera={() => void handleTestCamera()}
        />

        {mode === 'model-ar' && (
          <ModelARControls
            capabilities={capabilities}
            sessionState={
              xrSessionPurpose === 'model-ar' ? xrSessionState : 'idle'
            }
            hitDetected={hitDetected}
            activeAssetId={modelAssetId}
            customModels={customModels}
            interactionMode={modelInteractionMode}
            selectedModel={selectedModel}
            totalModels={activeModelList.length}
            autoSpin={autoSpin}
            onSelectAsset={setModelAssetId}
            onChangeInteractionMode={setModelInteractionMode}
            onUpdateSelected={handleUpdateSelectedModel}
            onToggleAutoSpin={() => setAutoSpin((prev) => !prev)}
            onDeleteSelected={handleDeleteSelectedModel}
            onResetScene={handleResetModelStage}
            onStartCameraModelAR={() => void handleStartWebXR('model-ar')}
            onExitCameraModelAR={() => void handleExitWebXR()}
            onPlaceAtReticle={() => void handlePlaceAtReticle()}
            onOpenCustomAssets={() => setIsCustomDrawerOpen(true)}
          />
        )}

        {mode === 'world-ar' && (
          <WorldARControls
            capabilities={capabilities}
            sessionState={
              xrSessionPurpose === 'world-ar' ? xrSessionState : 'idle'
            }
            sessionMessage={xrSessionMessage}
            hitDetected={hitDetected}
            activeAssetId={worldAssetId}
            customModels={customModels}
            selectedAnchor={selectedAnchor}
            xrAnchorCount={xrAnchors.length}
            persistentAnchorCount={persistentAnchorCount}
            fallbackCount={fallbackModels.length}
            onSelectAsset={setWorldAssetId}
            onStartWebXR={() => void handleStartWebXR('world-ar')}
            onExitWebXR={() => void handleExitWebXR()}
            onPlaceAtReticle={() => void handlePlaceAtReticle()}
            onUpdateSelectedAnchor={handleUpdateSelectedAnchor}
            onDeleteSelectedAnchor={handleDeleteSelectedAnchor}
            onClearAnchors={handleClearAnchors}
            onClearFallback={() => setFallbackModels([])}
            onOpenCustomAssets={() => setIsCustomDrawerOpen(true)}
          />
        )}

        {mode === 'object-tracking' && (
          <ObjectTrackingControls
            capabilities={capabilities}
            telemetry={trackingTelemetry}
            webarRocksStatus={webarRocksStatus}
            activeAttachAssetId={attachAssetId}
            customModels={customModels}
            onSelectAttachAsset={setAttachAssetId}
            onStartDetection={() => void handleStartObjectDetection()}
            onStopDetection={stopObjectDetection}
            onOpenCustomAssets={() => setIsCustomDrawerOpen(true)}
          />
        )}
      </div>

      <CustomObjectDrawer
        isOpen={isCustomDrawerOpen}
        customModels={customModels}
        customRegistrations={customRegistrations}
        onClose={() => setIsCustomDrawerOpen(false)}
        onAddCustomModel={handleAddCustomModel}
        onRemoveCustomModel={handleRemoveCustomModel}
        onAddCustomRegistration={(reg) =>
          setCustomRegistrations((prev) => [reg, ...prev])
        }
        onRemoveCustomRegistration={(id) =>
          setCustomRegistrations((prev) => prev.filter((r) => r.id !== id))
        }
      />
    </div>
  );
}
