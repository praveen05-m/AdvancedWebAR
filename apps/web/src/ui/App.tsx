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
import { ModelARControls, ModelARScene } from '../modules/model-ar';
import {
  WorldARControls,
  WorldARScene,
  type HitPoseSnapshot,
} from '../modules/world-tracking';
import { ARSceneCanvas } from '../rendering/ARSceneCanvas';
import type {
  ARMode,
  CapabilityReport,
  ModelInteractionMode,
  ModelPresetId,
  PlacedModelInstance,
  Vec3Tuple,
  WorldARSessionState,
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
  cameraPermission: 'checking',
  cameraDetail: 'Inspecting browser capabilities...',
  isMobileDevice: false,
  userAgent: '',
  checkedAt: '--:--:--',
};

function createInitialModelStage(): PlacedModelInstance[] {
  return [
    {
      id: 'initial-beacon',
      presetId: 'beacon',
      position: [0, 0, 0],
      rotationY: 0,
      scale: 1,
      source: 'model-stage',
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
  const [capabilities, setCapabilities] =
    useState<CapabilityReport>(INITIAL_CAPABILITIES);
  const [isCheckingCamera, setIsCheckingCamera] = useState(false);

  // Model AR state
  const [modelPresetId, setModelPresetId] = useState<ModelPresetId>('beacon');
  const [modelInteractionMode, setModelInteractionMode] =
    useState<ModelInteractionMode>('place');
  const [stageModels, setStageModels] = useState<PlacedModelInstance[]>(
    createInitialModelStage,
  );
  const [selectedModelId, setSelectedModelId] = useState<string | null>(
    'initial-beacon',
  );
  const [autoSpin, setAutoSpin] = useState(false);

  // World AR state (strictly separated from Model AR)
  const [worldPresetId, setWorldPresetId] = useState<ModelPresetId>('beacon');
  const [worldSessionState, setWorldSessionState] =
    useState<WorldARSessionState>('idle');
  const [worldSessionMessage, setWorldSessionMessage] = useState('');
  const [hitDetected, setHitDetected] = useState(false);
  const [xrAnchors, setXrAnchors] = useState<PlacedModelInstance[]>([]);
  const [fallbackModels, setFallbackModels] = useState<PlacedModelInstance[]>(
    [],
  );

  // Shared renderer & WebXR refs
  const glRef = useRef<THREE.WebGLRenderer | null>(null);
  const overlayRootRef = useRef<HTMLDivElement | null>(null);
  const xrHandleRef = useRef<ActiveWorldXRHandle | null>(null);
  const hitTestSourceRef = useRef<XRHitTestSource | null>(null);
  const latestHitPoseRef = useRef<HitPoseSnapshot | null>(null);
  const worldPresetRef = useRef<ModelPresetId>(worldPresetId);

  useEffect(() => {
    worldPresetRef.current = worldPresetId;
  }, [worldPresetId]);

  const refreshCapabilities = useCallback(async () => {
    const report = await detectCapabilities();
    setCapabilities(report);
  }, []);

  useEffect(() => {
    void refreshCapabilities();
  }, [refreshCapabilities]);

  useEffect(() => {
    return () => {
      void xrHandleRef.current?.end();
    };
  }, []);

  const isWebXRActive =
    worldSessionState === 'active-hit-test' ||
    worldSessionState === 'active-no-hit-test';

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

  // Model AR handlers
  const handleStagePlaceAtPoint = useCallback(
    (point: Vec3Tuple) => {
      const created: PlacedModelInstance = {
        id: nextId('model'),
        presetId: modelPresetId,
        position: point,
        rotationY: 0,
        scale: 1,
        source: 'model-stage',
        createdAt: Date.now(),
      };
      setStageModels((prev) => [...prev, created]);
      setSelectedModelId(created.id);
    },
    [modelPresetId],
  );

  const handleUpdateSelectedModel = useCallback(
    (patch: Partial<Pick<PlacedModelInstance, 'rotationY' | 'scale'>>) => {
      if (!selectedModelId) return;
      setStageModels((prev) =>
        prev.map((item) =>
          item.id === selectedModelId ? { ...item, ...patch } : item,
        ),
      );
    },
    [selectedModelId],
  );

  const handleDeleteSelectedModel = useCallback(() => {
    if (!selectedModelId) return;
    setStageModels((prev) => prev.filter((item) => item.id !== selectedModelId));
    setSelectedModelId(null);
  }, [selectedModelId]);

  const handleResetModelStage = useCallback(() => {
    const fresh = createInitialModelStage();
    setStageModels(fresh);
    setSelectedModelId(fresh[0].id);
    setAutoSpin(false);
  }, []);

  // World AR handlers
  const handlePlaceAtReticle = useCallback(() => {
    const pose = latestHitPoseRef.current;
    if (!pose) {
      return;
    }
    const anchor: PlacedModelInstance = {
      id: nextId('xr-anchor'),
      presetId: worldPresetRef.current,
      position: pose.position,
      rotationY: 0,
      quaternion: pose.quaternion,
      scale: 0.75,
      source: 'webxr-hit-test',
      createdAt: Date.now(),
    };
    setXrAnchors((prev) => [...prev, anchor]);
  }, []);

  const handleStartWebXR = useCallback(async () => {
    const gl = glRef.current;
    if (!gl) {
      setWorldSessionState('error');
      setWorldSessionMessage('WebGL renderer is not ready yet.');
      return;
    }

    const handle = await startWorldXRSession({
      gl,
      overlayRoot: overlayRootRef.current,
      onSessionStateChange: (nextState, msg) => {
        setWorldSessionState(nextState);
        setWorldSessionMessage(msg ?? '');
      },
      onHitTestStatusChange: (nextHitTestStatus) => {
        setCapabilities((prev) => ({
          ...prev,
          hitTestStatus: nextHitTestStatus,
          checkedAt: new Date().toLocaleTimeString(),
        }));
      },
      onSelect: handlePlaceAtReticle,
      onEnded: () => {
        xrHandleRef.current = null;
        hitTestSourceRef.current = null;
        latestHitPoseRef.current = null;
        setHitDetected(false);
      },
    });

    if (handle) {
      xrHandleRef.current = handle;
      hitTestSourceRef.current = handle.hitTestSource;
      setIsDebugOpen(false);
    }
  }, [handlePlaceAtReticle]);

  const handleExitWebXR = useCallback(async () => {
    await xrHandleRef.current?.end();
  }, []);

  const handleFallbackPlaceAtPoint = useCallback(
    (point: Vec3Tuple) => {
      const created: PlacedModelInstance = {
        id: nextId('demo-world'),
        presetId: worldPresetId,
        position: point,
        rotationY: 0,
        scale: 0.9,
        source: 'world-demo-fallback',
        createdAt: Date.now(),
      };
      setFallbackModels((prev) => [...prev, created]);
    },
    [worldPresetId],
  );

  const selectedModel =
    stageModels.find((item) => item.id === selectedModelId) ?? null;

  return (
    <div className={`app-shell ${isWebXRActive ? 'xr-active' : ''}`}>
      <ARSceneCanvas
        isWebXRActive={isWebXRActive}
        onRendererReady={(gl) => {
          glRef.current = gl;
        }}
      >
        {mode === 'model-ar' ? (
          <ModelARScene
            models={stageModels}
            selectedModelId={selectedModelId}
            interactionMode={modelInteractionMode}
            autoSpin={autoSpin}
            onSelectModel={setSelectedModelId}
            onPlaceAtPoint={handleStagePlaceAtPoint}
          />
        ) : (
          <WorldARScene
            isWebXRActive={isWebXRActive}
            hitTestSource={hitTestSourceRef.current}
            latestHitPoseRef={latestHitPoseRef}
            xrAnchors={xrAnchors}
            fallbackModels={fallbackModels}
            onFallbackPlaceAtPoint={handleFallbackPlaceAtPoint}
            onHitDetectedChange={setHitDetected}
          />
        )}
      </ARSceneCanvas>

      {/* DOM Overlay root for WebXR immersive-ar + standard HUD */}
      <div ref={overlayRootRef} className="hud-overlay">
        <ModeSelector
          mode={mode}
          isWebXRActive={isWebXRActive}
          onChangeMode={setMode}
          isDebugOpen={isDebugOpen}
          onToggleDebug={() => setIsDebugOpen((prev) => !prev)}
        />

        <CapabilityDebugPanel
          isOpen={isDebugOpen}
          mode={mode}
          worldSessionState={worldSessionState}
          capabilities={capabilities}
          isCheckingCamera={isCheckingCamera}
          onRecheck={() => void refreshCapabilities()}
          onTestCamera={() => void handleTestCamera()}
        />

        {mode === 'model-ar' ? (
          <ModelARControls
            activePresetId={modelPresetId}
            interactionMode={modelInteractionMode}
            selectedModel={selectedModel}
            totalModels={stageModels.length}
            autoSpin={autoSpin}
            onSelectPreset={setModelPresetId}
            onChangeInteractionMode={setModelInteractionMode}
            onUpdateSelected={handleUpdateSelectedModel}
            onToggleAutoSpin={() => setAutoSpin((prev) => !prev)}
            onDeleteSelected={handleDeleteSelectedModel}
            onResetScene={handleResetModelStage}
          />
        ) : (
          <WorldARControls
            capabilities={capabilities}
            sessionState={worldSessionState}
            sessionMessage={worldSessionMessage}
            hitDetected={hitDetected}
            activePresetId={worldPresetId}
            xrAnchorCount={xrAnchors.length}
            fallbackCount={fallbackModels.length}
            onSelectPreset={setWorldPresetId}
            onStartWebXR={() => void handleStartWebXR()}
            onExitWebXR={() => void handleExitWebXR()}
            onPlaceAtReticle={handlePlaceAtReticle}
            onClearAnchors={() => setXrAnchors([])}
            onClearFallback={() => setFallbackModels([])}
          />
        )}
      </div>
    </div>
  );
}
