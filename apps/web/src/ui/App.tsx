import { useCallback, useEffect, useRef, useState } from 'react';
import type * as THREE from 'three';
import {
  checkCameraAccessNow,
  detectCapabilities,
} from '../core/capabilities';
import {
  createInitialXRDiagnosticSteps,
  updateXRDiagnosticStep,
  type XRDiagnosticStep,
  type XRDiagnosticStepId,
  type XRDiagnosticStepStatus,
} from '../core/xrDiagnostics';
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
  type AnchorPoseDiagnostics,
  type HitPoseSnapshot,
  type PendingPlacementRequest,
  type ReticleFrameDiagnostics,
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
import { XRDiagnosticsPanel } from './XRDiagnosticsPanel';

const INITIAL_CAPABILITIES: CapabilityReport = {
  isSecureContext: false,
  origin: '',
  hasWebGL2: false,
  hasNavigatorXR: false,
  immersiveAr: 'checking',
  immersiveArDetail: 'Checking WebXR immersive-ar support...',
  hitTestApiAvailable: false,
  hitTestStatus: 'checking',
  anchorsApiAvailable: false,
  anchorsStatus: 'checking',
  domOverlayStatus: 'unknown',
  environmentBlendMode: 'unknown',
  cameraPermission: 'checking',
  cameraDetail: 'Inspecting browser capabilities...',
  isMobileDevice: false,
  isAndroid: false,
  isAndroidChrome: false,
  browserLabel: 'Detecting browser...',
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
  const [isDebugOpen, setIsDebugOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth > 768 : true,
  );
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
  const [hitTestSource, setHitTestSource] = useState<XRHitTestSource | null>(
    null,
  );
  const [hitDetected, setHitDetected] = useState(false);
  const [xrAnchors, setXrAnchors] = useState<PlacedModelInstance[]>([]);
  const [selectedAnchorId, setSelectedAnchorId] = useState<string | null>(null);
  const [worldPlacementFeedback, setWorldPlacementFeedback] = useState('');
  const [xrDiagnosticSteps, setXrDiagnosticSteps] = useState<
    XRDiagnosticStep[]
  >(createInitialXRDiagnosticSteps);
  const [isXRTraceOpen, setIsXRTraceOpen] = useState(false);
  const [fallbackModels, setFallbackModels] = useState<PlacedModelInstance[]>(
    [],
  );

  // Object Tracking state
  const [attachAssetId, setAttachAssetId] = useState<ModelAssetId>('beacon');
  const [trackedObjects, setTrackedObjects] = useState<TrackedObject[]>([]);
  const [selectedTrackId, setSelectedTrackId] = useState<string | null>(null);
  const [videoDimensions, setVideoDimensions] = useState<{
    width: number;
    height: number;
  } | null>(null);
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
  const sceneRef = useRef<THREE.Scene | null>(null);
  const overlayRootRef = useRef<HTMLDivElement | null>(null);
  const xrHandleRef = useRef<ActiveWorldXRHandle | null>(null);
  const anchorsMapRef = useRef<Map<string, XRAnchor>>(new Map());
  const latestHitPoseRef = useRef<HitPoseSnapshot | null>(null);
  const pendingPlacementRef = useRef<PendingPlacementRequest | null>(null);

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
  const detectionRunIdRef = useRef(0);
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

  const reportXRStep = useCallback(
    (
      id: XRDiagnosticStepId,
      status: XRDiagnosticStepStatus,
      detail: string,
      error?: string,
    ) => {
      setXrDiagnosticSteps((prev) =>
        updateXRDiagnosticStep(prev, id, status, detail, error),
      );
      if (status === 'fail') {
        setIsXRTraceOpen(true);
      }
    },
    [],
  );

  const refreshCapabilities = useCallback(async () => {
    const report = await detectCapabilities();
    setCapabilities(report);
    setXrDiagnosticSteps((prev) => {
      let next = updateXRDiagnosticStep(
        prev,
        2,
        report.hasNavigatorXR ? 'pass' : 'fail',
        report.hasNavigatorXR
          ? `navigator.xr present (${report.browserLabel})`
          : `navigator.xr missing (${report.browserLabel})`,
        report.hasNavigatorXR ? undefined : report.immersiveArDetail,
      );
      next = updateXRDiagnosticStep(
        next,
        3,
        report.immersiveAr === 'supported' ? 'pass' : 'fail',
        report.immersiveAr === 'supported'
          ? 'isSessionSupported("immersive-ar") = true'
          : `immersive-ar=${report.immersiveAr}: ${report.immersiveArDetail}`,
        report.immersiveAr === 'supported'
          ? undefined
          : report.immersiveArDetail,
      );
      return next;
    });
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
    const hadActiveStream =
      trackingActiveRef.current || Boolean(mediaStreamRef.current);
    detectionRunIdRef.current += 1;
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
    setVideoDimensions(null);
    setAttachedModelsByTrack({});
    setTrackingTelemetry(INITIAL_TELEMETRY);
    if (hadActiveStream) {
      setCapabilities((prev) => ({
        ...prev,
        cameraDetail: 'Camera stream stopped and released.',
        checkedAt: new Date().toLocaleTimeString(),
      }));
    }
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

  // Ensure html, body, and #root are fully transparent during WebXR camera passthrough
  useEffect(() => {
    document.documentElement.classList.toggle(
      'xr-session-active',
      isWebXRActive,
    );
    document.body.classList.toggle('xr-session-active', isWebXRActive);
    return () => {
      document.documentElement.classList.remove('xr-session-active');
      document.body.classList.remove('xr-session-active');
    };
  }, [isWebXRActive]);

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
    setStageModels((prev) => prev.filter((item) => item.assetId !== assetId));
    setXrModelInstances((prev) =>
      prev.filter((item) => item.assetId !== assetId),
    );
    setXrAnchors((prev) => {
      prev
        .filter((item) => item.assetId === assetId)
        .forEach((item) => xrHandleRef.current?.deleteAnchor(item.id));
      return prev.filter((item) => item.assetId !== assetId);
    });
    setFallbackModels((prev) =>
      prev.filter((item) => item.assetId !== assetId),
    );
    setAttachedModelsByTrack((prev) => {
      const next: Record<string, ModelAssetId> = {};
      for (const [trackId, assignedId] of Object.entries(prev)) {
        if (assignedId !== assetId) {
          next[trackId] = assignedId;
        }
      }
      return next;
    });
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
      xrHandleRef.current?.deleteAnchor(selectedModelId);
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

  // Shared WebXR placement callback executed synchronously inside active XRFrame
  // so hitResult.createAnchor() / xrFrame.createAnchor() succeeds on ARCore.
  const placeAtLiveXRFrame = useCallback(
    async (
      pose: HitPoseSnapshot,
      xrFrame?: XRFrame,
      referenceSpace?: XRReferenceSpace,
    ) => {
      const purpose = xrPurposeRef.current;
      const handle = xrHandleRef.current;

      if (purpose === 'model-ar') {
        const assetId = modelAssetRef.current;
        const instanceId = nextId('xr-model');
        const createdAnchor = handle
          ? await handle.createPersistentAnchor(
              instanceId,
              pose.hitResult,
              xrFrame,
              referenceSpace,
              pose.poseTransform,
            )
          : null;
        if (handle) {
          anchorsMapRef.current = handle.anchors;
        }
        const placed: PlacedModelInstance = {
          id: instanceId,
          assetId,
          customModelUrl: resolveCustomModelUrl(assetId),
          position: pose.position,
          rotationY: 0,
          quaternion: pose.quaternion,
          scale: 0.85,
          source: 'webxr-model-ar',
          anchorId: createdAnchor ? instanceId : undefined,
          createdAt: Date.now(),
        };
        setXrModelInstances((prev) => [...prev, placed]);
        setSelectedModelId(placed.id);
        return;
      }

      // World AR: create genuine persistent XRAnchor inside the active XRFrame
      const assetId = worldAssetRef.current;
      const instanceId = nextId('xr-anchor');
      const createdAnchor = handle
        ? await handle.createPersistentAnchor(
            instanceId,
            pose.hitResult,
            xrFrame,
            referenceSpace,
            pose.poseTransform,
          )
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
      setWorldPlacementFeedback(
        createdAnchor
          ? `Object anchored to surface (XRAnchor active).`
          : `Object placed via hit-test pose (no XRAnchor).`,
      );
      setSelectedAnchorId(anchorInstance.id);
    },
    [resolveCustomModelUrl],
  );

  const handlePlaceAtReticle = useCallback(() => {
    if (!latestHitPoseRef.current) {
      reportXRStep(
        14,
        'fail',
        'Placement triggered with no active hit-test pose (reticle not locked on surface).',
      );
      return;
    }
    reportXRStep(
      14,
      'running',
      'Placement tap received — queuing anchor creation for next active XRFrame...',
    );
    // Queue onto the next active XRFrame inside WorldARReticle (with TTL expiry)
    // so anchor creation runs while the XRHitTestResult's frame is active.
    pendingPlacementRef.current = {
      requestedAt: Date.now(),
      callback: (livePose, xrFrame, referenceSpace) => {
        void placeAtLiveXRFrame(livePose, xrFrame, referenceSpace);
      },
    };
  }, [placeAtLiveXRFrame, reportXRStep]);

  const handleReticleFrameDiagnostics = useCallback(
    (info: ReticleFrameDiagnostics) => {
      reportXRStep(
        11,
        info.xrFrameCount > 0 ? 'pass' : 'running',
        `Received ${info.xrFrameCount} XRFrame(s) | refSpace=${info.hasReferenceSpace ? 'ready' : 'null'}`,
        info.hasReferenceSpace ? undefined : info.error,
      );

      if (info.error) {
        reportXRStep(12, 'fail', info.error, info.error);
        reportXRStep(13, 'fail', 'Reticle hidden due to hit-test error', info.error);
        return;
      }

      reportXRStep(
        12,
        info.hitFrameCount > 0 ? 'pass' : 'running',
        info.hitFrameCount > 0
          ? `Hit-test results received on ${info.hitFrameCount} frame(s) (latest=${info.lastHitCount})`
          : `0 hit-test results so far across ${info.xrFrameCount} frame(s) — pan slowly over textured surface`,
      );

      reportXRStep(
        13,
        info.reticleVisible ? 'pass' : 'running',
        info.reticleVisible && info.reticlePos
          ? `Reticle visible at [${info.reticlePos.map((n) => n.toFixed(2)).join(', ')}]`
          : 'Reticle hidden (waiting for surface plane hit)',
      );
    },
    [reportXRStep],
  );

  const handleAnchorPoseDiagnostics = useCallback(
    (info: AnchorPoseDiagnostics) => {
      if (info.error) {
        reportXRStep(16, 'fail', info.error, info.error);
        return;
      }
      reportXRStep(
        16,
        'pass',
        `XRAnchor pose updated ${info.updateCount}x (${info.anchorId}) at [${info.position.map((n) => n.toFixed(2)).join(', ')}]`,
      );
    },
    [reportXRStep],
  );

  const handleWorldObjectRendered = useCallback(
    (count: number, assetIds: string[]) => {
      reportXRStep(
        17,
        'pass',
        `${count} 3D object(s) mounted in WebXR scene (${assetIds.join(', ')})`,
      );
    },
    [reportXRStep],
  );

  const handleStartWebXR = useCallback(
    async (purpose: WebXRSessionPurpose) => {
      // Reset steps 4..17 for this fresh session attempt while keeping capability checks 2..3
      setXrDiagnosticSteps((prev) => {
        const fresh = createInitialXRDiagnosticSteps();
        const step2 = prev.find((s) => s.id === 2);
        const step3 = prev.find((s) => s.id === 3);
        let next = fresh.map((step) => {
          if (step.id === 2 && step2) return step2;
          if (step.id === 3 && step3) return step3;
          return step;
        });
        next = updateXRDiagnosticStep(
          next,
          1,
          'pass',
          `Clicked Start WebXR (${purpose})`,
        );
        return next;
      });
      if (purpose === 'world-ar') {
        setIsXRTraceOpen(true);
      }

      const gl = glRef.current;
      if (!gl) {
        const msg = 'WebGL renderer is not ready yet.';
        reportXRStep(9, 'fail', msg, msg);
        setXrSessionState('error');
        setXrSessionMessage(msg);
        return;
      }

      const handleContextLost = () => {
        reportXRStep(
          9,
          'fail',
          'WebGL context lost (webglcontextlost) during WebXR session.',
          'WebGL context lost (webglcontextlost) during WebXR session.',
        );
      };
      gl.domElement?.addEventListener?.('webglcontextlost', handleContextLost, {
        once: true,
      });

      setXrSessionPurpose(purpose);
      xrPurposeRef.current = purpose;

      const handle = await startWorldXRSession({
        purpose,
        gl,
        scene: sceneRef.current,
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
        onBlendModeChange: (blendMode) => {
          setCapabilities((prev) => ({
            ...prev,
            environmentBlendMode: blendMode,
          }));
        },
        onDiagnosticStep: reportXRStep,
        onSelect: () => {
          handlePlaceAtReticle();
        },
        onEnded: () => {
          gl.domElement?.removeEventListener?.(
            'webglcontextlost',
            handleContextLost,
          );
          xrHandleRef.current = null;
          pendingPlacementRef.current = null;
          setHitTestSource(null);
          anchorsMapRef.current = new Map();
          latestHitPoseRef.current = null;
          setHitDetected(false);
          setXrAnchors([]);
          setSelectedAnchorId(null);
          setWorldPlacementFeedback('');
          setXrModelInstances([]);
          setSelectedModelId((prev) =>
            prev?.startsWith('xr-model-') ? null : prev,
          );
          setXrSessionPurpose(null);
          xrPurposeRef.current = null;
        },
      });

      if (handle) {
        xrHandleRef.current = handle;
        setHitTestSource(handle.hitTestSource);
        anchorsMapRef.current = handle.anchors;
        setIsDebugOpen(false);
      } else {
        // Keep xrSessionPurpose set so the active mode displays the WebXR error banner.
        setHitTestSource(null);
      }
    },
    [handlePlaceAtReticle, reportXRStep],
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
    setXrAnchors((prev) => {
      const next = prev.filter((item) => item.id !== selectedAnchorId);
      setSelectedAnchorId(next.length > 0 ? next[next.length - 1].id : null);
      return next;
    });
  }, [selectedAnchorId]);

  const handleClearAnchors = useCallback(() => {
    xrHandleRef.current?.clearAnchors();
    setXrAnchors([]);
    setSelectedAnchorId(null);
    setWorldPlacementFeedback('');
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
    const runId = detectionRunIdRef.current;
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

      if (runId !== detectionRunIdRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      mediaStreamRef.current = stream;

      const video = videoRef.current;
      if (video) {
        video.srcObject = stream;
        await video.play();
      }

      if (runId !== detectionRunIdRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        if (video) video.srcObject = null;
        return;
      }

      const detector = new CocoSsdDetector();
      const { runtimeBackend } = await detector.initialize();

      if (runId !== detectionRunIdRef.current) {
        detector.dispose();
        stream.getTracks().forEach((track) => track.stop());
        if (video) video.srcObject = null;
        return;
      }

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
      let lastInferenceStart = 0;
      const MIN_INFERENCE_INTERVAL_MS = 70; // ~14 FPS cap for smooth mobile thermals

      const runFrame = async () => {
        if (!trackingActiveRef.current || runId !== detectionRunIdRef.current) {
          return;
        }
        const activeVideo = videoRef.current;
        const activeDetector = detectorRef.current;
        const now = performance.now();

        if (
          activeVideo &&
          activeDetector &&
          activeVideo.readyState >= 2 &&
          activeVideo.videoWidth > 0 &&
          now - lastInferenceStart >= MIN_INFERENCE_INTERVAL_MS
        ) {
          lastInferenceStart = now;
          const vw = activeVideo.videoWidth;
          const vh = activeVideo.videoHeight;
          setVideoDimensions((prev) =>
            prev && prev.width === vw && prev.height === vh
              ? prev
              : { width: vw, height: vh },
          );

          const t0 = performance.now();
          try {
            const detections = await activeDetector.detect(activeVideo);
            if (
              !trackingActiveRef.current ||
              runId !== detectionRunIdRef.current
            ) {
              return;
            }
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

            if (
              trackingActiveRef.current &&
              runId === detectionRunIdRef.current
            ) {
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
            if (
              trackingActiveRef.current &&
              runId === detectionRunIdRef.current
            ) {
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

        if (trackingActiveRef.current && runId === detectionRunIdRef.current) {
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
  const xrTracePassedCount = xrDiagnosticSteps.filter(
    (s) => s.status === 'pass',
  ).length;
  const firstFailedXRStep =
    xrDiagnosticSteps.find((s) => s.status === 'fail' && s.id >= 4) ?? null;
  const xrTraceFailedSummary = firstFailedXRStep
    ? `Step ${firstFailedXRStep.id} (${firstFailedXRStep.label}) failed: ${firstFailedXRStep.error ?? firstFailedXRStep.detail}`
    : null;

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
        onRendererReady={(gl, scene) => {
          glRef.current = gl;
          sceneRef.current = scene;
        }}
      >
        {mode === 'model-ar' && (
          <ModelARScene
            isWebXRActive={isWebXRActive && xrSessionPurpose === 'model-ar'}
            hitTestSource={hitTestSource}
            anchorsMapRef={anchorsMapRef}
            latestHitPoseRef={latestHitPoseRef}
            pendingPlacementRef={pendingPlacementRef}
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
            hitTestSource={hitTestSource}
            anchorsMapRef={anchorsMapRef}
            latestHitPoseRef={latestHitPoseRef}
            pendingPlacementRef={pendingPlacementRef}
            xrAnchors={xrAnchors}
            selectedAnchorId={selectedAnchorId}
            fallbackModels={fallbackModels}
            onSelectAnchor={setSelectedAnchorId}
            onFallbackPlaceAtPoint={handleFallbackPlaceAtPoint}
            onHitDetectedChange={setHitDetected}
            onFrameDiagnostics={handleReticleFrameDiagnostics}
            onAnchorPoseDiagnostics={handleAnchorPoseDiagnostics}
            onObjectRendered={handleWorldObjectRendered}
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
          videoDimensions={videoDimensions}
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

        {mode === 'world-ar' && (
          <XRDiagnosticsPanel
            isOpen={isXRTraceOpen}
            steps={xrDiagnosticSteps}
            origin={capabilities.origin}
            browserLabel={capabilities.browserLabel}
            userAgent={capabilities.userAgent}
            mode={mode}
            sessionState={xrSessionState}
            onToggle={() => setIsXRTraceOpen((prev) => !prev)}
          />
        )}

        {mode === 'model-ar' && (
          <ModelARControls
            capabilities={capabilities}
            sessionState={
              xrSessionPurpose === 'model-ar' ? xrSessionState : 'idle'
            }
            sessionMessage={
              xrSessionPurpose === 'model-ar' ? xrSessionMessage : ''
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
            onPlaceAtReticle={handlePlaceAtReticle}
            onOpenCustomAssets={() => setIsCustomDrawerOpen(true)}
          />
        )}

        {mode === 'world-ar' && (
          <WorldARControls
            capabilities={capabilities}
            sessionState={
              xrSessionPurpose === 'world-ar' ? xrSessionState : 'idle'
            }
            sessionMessage={
              xrSessionPurpose === 'world-ar' ? xrSessionMessage : ''
            }
            placementFeedback={worldPlacementFeedback}
            hitDetected={hitDetected}
            activeAssetId={worldAssetId}
            customModels={customModels}
            xrAnchors={xrAnchors}
            selectedAnchor={selectedAnchor}
            xrAnchorCount={xrAnchors.length}
            persistentAnchorCount={persistentAnchorCount}
            fallbackCount={fallbackModels.length}
            xrTraceOpen={isXRTraceOpen}
            xrTracePassedCount={xrTracePassedCount}
            xrTraceFailedSummary={xrTraceFailedSummary}
            onSelectAsset={setWorldAssetId}
            onSelectAnchor={setSelectedAnchorId}
            onToggleXRTrace={() => setIsXRTraceOpen((prev) => !prev)}
            onStartWebXR={() => void handleStartWebXR('world-ar')}
            onExitWebXR={() => void handleExitWebXR()}
            onPlaceAtReticle={handlePlaceAtReticle}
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
    </div>
  );
}
