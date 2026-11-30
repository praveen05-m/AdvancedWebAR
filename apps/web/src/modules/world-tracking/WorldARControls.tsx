import { MODEL_PRESETS } from '../../shared/models';
import type {
  CapabilityReport,
  CustomModelAsset,
  ModelAssetId,
  PlacedModelInstance,
  WorldARSessionState,
} from '../../shared/types';

export interface WorldARControlsProps {
  capabilities: CapabilityReport;
  sessionState: WorldARSessionState;
  sessionMessage: string;
  placementFeedback?: string;
  hitDetected: boolean;
  activeAssetId: ModelAssetId;
  customModels: CustomModelAsset[];
  xrAnchors: PlacedModelInstance[];
  selectedAnchor: PlacedModelInstance | null;
  xrAnchorCount: number;
  persistentAnchorCount: number;
  fallbackCount: number;
  xrTraceOpen: boolean;
  xrTracePassedCount: number;
  xrTraceFailedSummary: string | null;
  onSelectAsset: (assetId: ModelAssetId) => void;
  onSelectAnchor: (id: string) => void;
  onToggleXRTrace: () => void;
  onStartWebXR: () => void;
  onExitWebXR: () => void;
  onPlaceAtReticle: () => void;
  onUpdateSelectedAnchor: (
    patch: Partial<Pick<PlacedModelInstance, 'rotationY' | 'scale'>>,
  ) => void;
  onDeleteSelectedAnchor: () => void;
  onClearAnchors: () => void;
  onClearFallback: () => void;
  onOpenCustomAssets: () => void;
}

export function WorldARControls({
  capabilities,
  sessionState,
  sessionMessage,
  placementFeedback,
  hitDetected,
  activeAssetId,
  customModels,
  xrAnchors,
  selectedAnchor,
  xrAnchorCount,
  persistentAnchorCount,
  fallbackCount,
  xrTraceOpen,
  xrTracePassedCount,
  xrTraceFailedSummary,
  onSelectAsset,
  onSelectAnchor,
  onToggleXRTrace,
  onStartWebXR,
  onExitWebXR,
  onPlaceAtReticle,
  onUpdateSelectedAnchor,
  onDeleteSelectedAnchor,
  onClearAnchors,
  onClearFallback,
  onOpenCustomAssets,
}: WorldARControlsProps) {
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

  const anchorRotationDeg = selectedAnchor
    ? Math.round(((selectedAnchor.rotationY * 180) / Math.PI + 360) % 360)
    : 0;

  return (
    <section className="control-dock" aria-label="World AR Controls">
      {isWebXRActive ? (
        <>
          <div className="dock-header">
            <div>
              <span className="badge badge-success">
                REAL WEBXR —{' '}
                {sessionState === 'active-hit-test'
                  ? capabilities.anchorsStatus === 'confirmed'
                    ? 'HIT-TEST + XRANCHOR LIVE'
                    : 'HIT-TEST LIVE (STATIC POSE)'
                  : 'NO HIT-TEST'}
              </span>
              <p className="dock-hint">
                {sessionState === 'active-hit-test'
                  ? hitDetected
                    ? 'Surface locked! Tap screen or press "Place at Reticle" to anchor a model.'
                    : 'Move your phone slowly over a textured flat surface to detect a plane...'
                  : 'WebXR immersive-ar is active, but this device/session does not expose hit-test.'}
              </p>
            </div>
            <span className="count-pill">
              {xrAnchorCount} placed
              {persistentAnchorCount > 0 ? ` (${persistentAnchorCount} XRAnchor)` : ''}
            </span>
          </div>

          {sessionState === 'active-no-hit-test' && sessionMessage && (
            <div className="alert-banner" role="alert">
              {sessionMessage}
            </div>
          )}

          {xrTraceFailedSummary && (
            <div className="alert-banner" role="alert">
              {xrTraceFailedSummary}
            </div>
          )}

          <div className="pill-row" role="group" aria-label="Anchor Model Asset">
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

          <div className="action-row">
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
              onClick={onToggleXRTrace}
            >
              {xrTraceOpen
                ? `Hide Trace (${xrTracePassedCount}/17)`
                : `XR Trace (${xrTracePassedCount}/17)`}
            </button>

            <button
              type="button"
              className="btn-ghost"
              onClick={onOpenCustomAssets}
            >
              Upload .GLB
            </button>
            <button type="button" className="btn-ghost" onClick={onClearAnchors}>
              Clear All
            </button>
            <button type="button" className="btn-danger-sm" onClick={onExitWebXR}>
              Exit WebXR AR
            </button>
          </div>

          {placementFeedback && (
            <p className="tone-ok status-msg">{placementFeedback}</p>
          )}

          {xrAnchors.length > 1 && (
            <div className="pill-row" role="group" aria-label="Placed World Anchors">
              {xrAnchors.map((anchor, index) => (
                <button
                  key={anchor.id}
                  type="button"
                  className={`pill-btn ${selectedAnchor?.id === anchor.id ? 'active' : ''}`}
                  onClick={() => onSelectAnchor(anchor.id)}
                >
                  #{index + 1}{' '}
                  {anchor.source === 'webxr-anchor' ? 'XRAnchor' : 'Pose'}
                </button>
              ))}
            </div>
          )}

          {selectedAnchor && (
            <div className="inspector-box">
              <div className="slider-group">
                <label htmlFor="anchor-scale">
                  Scale <strong>{selectedAnchor.scale.toFixed(2)}x</strong>
                </label>
                <input
                  id="anchor-scale"
                  type="range"
                  min={0.3}
                  max={2.2}
                  step={0.05}
                  value={selectedAnchor.scale}
                  onChange={(e) =>
                    onUpdateSelectedAnchor({ scale: Number(e.target.value) })
                  }
                />
              </div>

              <div className="slider-group">
                <label htmlFor="anchor-rotation">
                  Rotate Y <strong>{anchorRotationDeg}°</strong>
                </label>
                <input
                  id="anchor-rotation"
                  type="range"
                  min={0}
                  max={360}
                  step={5}
                  value={anchorRotationDeg}
                  onChange={(e) =>
                    onUpdateSelectedAnchor({
                      rotationY: (Number(e.target.value) * Math.PI) / 180,
                    })
                  }
                />
              </div>

              <button
                type="button"
                className="btn-danger-sm"
                onClick={onDeleteSelectedAnchor}
              >
                Remove
              </button>
            </div>
          )}
        </>
      ) : (
        <>
          <div className="dock-header">
            <div>
              {canStartWebXR ? (
                <span className="badge badge-success">WEBXR IMMERSIVE-AR READY</span>
              ) : (
                <span className="badge badge-warning">
                  NON-WEBXR DEMO FALLBACK — NOT REAL WORLD AR
                </span>
              )}
              <p className="dock-hint">
                {canStartWebXR
                  ? 'This device reports WebXR immersive-ar support. Start a real WebXR session to probe live hit-test surface detection and persistent XRAnchors.'
                  : `${capabilities.immersiveArDetail} Showing a clearly labeled virtual ground-plane demo below — not real World AR.`}
              </p>
            </div>
            <span className="count-pill">{fallbackCount} demo</span>
          </div>

          {sessionMessage && sessionState === 'error' && (
            <div className="alert-banner" role="alert">
              {sessionMessage}
            </div>
          )}

          {xrTraceFailedSummary && sessionState !== 'error' && (
            <div className="alert-banner" role="alert">
              {xrTraceFailedSummary}
            </div>
          )}

          <div className="pill-row" role="group" aria-label="Placement Model Asset">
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

          <div className="action-row">
            {canStartWebXR ? (
              <button
                type="button"
                className="btn-primary"
                disabled={sessionState === 'requesting'}
                onClick={onStartWebXR}
              >
                {sessionState === 'requesting'
                  ? 'Starting WebXR...'
                  : 'Start Real WebXR World AR'}
              </button>
            ) : canProbeWebXR ? (
              <button
                type="button"
                className="btn-ghost"
                disabled={sessionState === 'requesting'}
                onClick={onStartWebXR}
              >
                {sessionState === 'requesting'
                  ? 'Requesting WebXR...'
                  : 'Try WebXR World AR (Diagnostics)'}
              </button>
            ) : (
              <button type="button" className="btn-disabled" disabled>
                WebXR World AR Unavailable
              </button>
            )}

            <button
              type="button"
              className="btn-ghost"
              onClick={onToggleXRTrace}
            >
              {xrTraceOpen
                ? `Hide Trace (${xrTracePassedCount}/17)`
                : `XR Trace (${xrTracePassedCount}/17)`}
            </button>

            <button
              type="button"
              className="btn-ghost"
              onClick={onOpenCustomAssets}
            >
              Upload .GLB
            </button>

            <button type="button" className="btn-ghost" onClick={onClearFallback}>
              Clear Demo Floor
            </button>
          </div>
        </>
      )}
    </section>
  );
}
