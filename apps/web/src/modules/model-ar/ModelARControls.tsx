import { MODEL_PRESETS } from '../../shared/models';
import type {
  CapabilityReport,
  CustomModelAsset,
  ModelAssetId,
  ModelInteractionMode,
  PlacedModelInstance,
  WebXRSessionState,
} from '../../shared/types';

export interface ModelARControlsProps {
  capabilities: CapabilityReport;
  sessionState: WebXRSessionState;
  sessionMessage?: string;
  hitDetected: boolean;
  activeAssetId: ModelAssetId;
  customModels: CustomModelAsset[];
  interactionMode: ModelInteractionMode;
  selectedModel: PlacedModelInstance | null;
  totalModels: number;
  autoSpin: boolean;
  onSelectAsset: (assetId: ModelAssetId) => void;
  onChangeInteractionMode: (mode: ModelInteractionMode) => void;
  onUpdateSelected: (
    patch: Partial<Pick<PlacedModelInstance, 'rotationY' | 'scale'>>,
  ) => void;
  onToggleAutoSpin: () => void;
  onDeleteSelected: () => void;
  onResetScene: () => void;
  onStartCameraModelAR: () => void;
  onExitCameraModelAR: () => void;
  onPlaceAtReticle: () => void;
  onOpenCustomAssets: () => void;
}

export function ModelARControls({
  capabilities,
  sessionState,
  sessionMessage,
  hitDetected,
  activeAssetId,
  customModels,
  interactionMode,
  selectedModel,
  totalModels,
  autoSpin,
  onSelectAsset,
  onChangeInteractionMode,
  onUpdateSelected,
  onToggleAutoSpin,
  onDeleteSelected,
  onResetScene,
  onStartCameraModelAR,
  onExitCameraModelAR,
  onPlaceAtReticle,
  onOpenCustomAssets,
}: ModelARControlsProps) {
  const isWebXRActive =
    sessionState === 'active-hit-test' || sessionState === 'active-no-hit-test';
  const canStartWebXR =
    capabilities.isSecureContext && capabilities.immersiveAr === 'supported';
  const canProbeWebXR =
    !canStartWebXR &&
    capabilities.isSecureContext &&
    capabilities.hasNavigatorXR &&
    capabilities.isAndroid &&
    capabilities.immersiveAr === 'unsupported';

  const rotationDeg = selectedModel
    ? Math.round(((selectedModel.rotationY * 180) / Math.PI + 360) % 360)
    : 0;

  return (
    <section className="control-dock" aria-label="Model AR Controls">
      <div className="dock-header">
        <div>
          {isWebXRActive ? (
            <span className="badge badge-success">
              REAL CAMERA MODEL AR (WEBXR)
            </span>
          ) : (
            <span className="badge badge-warning">
              3D MODEL PREVIEW STAGE (NON-AR — DESKTOP / FALLBACK)
            </span>
          )}
          <p className="dock-hint">
            {isWebXRActive
              ? hitDetected
                ? 'Surface detected. Tap screen or "Place at Reticle" to place the selected 3D model in real camera AR.'
                : 'Move your phone slowly over a textured flat surface to detect placement height...'
              : canStartWebXR
                ? 'WebXR camera AR is ready. Tap "Place in Camera AR (WebXR)" to open the real phone camera.'
                : interactionMode === 'place'
                  ? `${capabilities.immersiveArDetail} Testing 3D placement, scaling, rotation, and .GLB loading on the non-AR R3F preview stage.`
                  : 'Drag to orbit, pinch to zoom, and tap any model on the non-AR preview stage to transform it.'}
          </p>
        </div>
        <span className="count-pill">{totalModels} placed</span>
      </div>

      {sessionMessage && sessionState === 'error' && (
        <div className="alert-banner" role="alert">
          {sessionMessage}
        </div>
      )}

      {/* Built-in presets + custom uploaded GLB/GLTF models */}
      <div className="pill-row" role="group" aria-label="3D Model Assets">
        {MODEL_PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            className={`pill-btn ${activeAssetId === preset.id ? 'active' : ''}`}
            onClick={() => onSelectAsset(preset.id)}
          >
            <span
              className="color-dot"
              style={{ backgroundColor: preset.accentColor }}
            />
            {preset.name}
          </button>
        ))}

        {customModels.map((model) => (
          <button
            key={model.id}
            type="button"
            className={`pill-btn ${activeAssetId === model.id ? 'active' : ''}`}
            onClick={() => onSelectAsset(model.id)}
          >
            <span className="color-dot" style={{ backgroundColor: '#f472b6' }} />
            {model.name} (.{model.format})
          </button>
        ))}
      </div>

      {/* Actions */}
      <div className="action-row">
        {isWebXRActive ? (
          <>
            {sessionState === 'active-hit-test' && (
              <button
                type="button"
                className="btn-primary"
                disabled={!hitDetected}
                onClick={onPlaceAtReticle}
              >
                {hitDetected ? 'Place at Reticle' : 'Scanning Surface...'}
              </button>
            )}
            <button
              type="button"
              className="btn-ghost"
              onClick={onOpenCustomAssets}
            >
              Upload .GLB
            </button>
            <button
              type="button"
              className="btn-danger-sm"
              onClick={onExitCameraModelAR}
            >
              Exit Camera AR
            </button>
          </>
        ) : (
          <>
            {canStartWebXR && (
              <button
                type="button"
                className="btn-primary"
                disabled={sessionState === 'requesting'}
                onClick={onStartCameraModelAR}
              >
                {sessionState === 'requesting'
                  ? 'Starting AR...'
                  : 'Place in Camera AR (WebXR)'}
              </button>
            )}

            {canProbeWebXR && (
              <button
                type="button"
                className="btn-ghost"
                disabled={sessionState === 'requesting'}
                onClick={onStartCameraModelAR}
              >
                {sessionState === 'requesting'
                  ? 'Requesting WebXR...'
                  : 'Try WebXR Camera AR'}
              </button>
            )}

            <div
              className="segmented-mini"
              role="group"
              aria-label="Stage Interaction Mode"
            >
              <button
                type="button"
                className={interactionMode === 'place' ? 'active' : ''}
                onClick={() => onChangeInteractionMode('place')}
              >
                Tap to Place
              </button>
              <button
                type="button"
                className={interactionMode === 'inspect' ? 'active' : ''}
                onClick={() => onChangeInteractionMode('inspect')}
              >
                Inspect
              </button>
            </div>

            <button
              type="button"
              className="btn-ghost"
              onClick={onOpenCustomAssets}
            >
              Upload .GLB
            </button>

            <button
              type="button"
              className="btn-ghost"
              onClick={onToggleAutoSpin}
            >
              {autoSpin ? 'Stop Spin' : 'Auto-Spin'}
            </button>

            <button type="button" className="btn-ghost" onClick={onResetScene}>
              Reset
            </button>
          </>
        )}
      </div>

      {/* Transform controls for selected model */}
      {selectedModel && (
        <div className="inspector-box">
          <div className="slider-group">
            <label htmlFor="model-scale">
              Scale <strong>{selectedModel.scale.toFixed(2)}x</strong>
            </label>
            <input
              id="model-scale"
              type="range"
              min={0.3}
              max={2.4}
              step={0.05}
              value={selectedModel.scale}
              onChange={(e) =>
                onUpdateSelected({ scale: Number(e.target.value) })
              }
            />
          </div>

          <div className="slider-group">
            <label htmlFor="model-rotation">
              Rotate Y <strong>{rotationDeg}°</strong>
            </label>
            <input
              id="model-rotation"
              type="range"
              min={0}
              max={360}
              step={5}
              value={rotationDeg}
              onChange={(e) =>
                onUpdateSelected({
                  rotationY: (Number(e.target.value) * Math.PI) / 180,
                })
              }
            />
          </div>

          <button
            type="button"
            className="btn-danger-sm"
            onClick={onDeleteSelected}
          >
            Remove
          </button>
        </div>
      )}
    </section>
  );
}
