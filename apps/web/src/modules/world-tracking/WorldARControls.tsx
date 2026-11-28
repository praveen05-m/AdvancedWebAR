import { MODEL_PRESETS } from '../../shared/models';
import type {
  CapabilityReport,
  ModelPresetId,
  WorldARSessionState,
} from '../../shared/types';

export interface WorldARControlsProps {
  capabilities: CapabilityReport;
  sessionState: WorldARSessionState;
  sessionMessage: string;
  hitDetected: boolean;
  activePresetId: ModelPresetId;
  xrAnchorCount: number;
  fallbackCount: number;
  onSelectPreset: (presetId: ModelPresetId) => void;
  onStartWebXR: () => void;
  onExitWebXR: () => void;
  onPlaceAtReticle: () => void;
  onClearAnchors: () => void;
  onClearFallback: () => void;
}

export function WorldARControls({
  capabilities,
  sessionState,
  sessionMessage,
  hitDetected,
  activePresetId,
  xrAnchorCount,
  fallbackCount,
  onSelectPreset,
  onStartWebXR,
  onExitWebXR,
  onPlaceAtReticle,
  onClearAnchors,
  onClearFallback,
}: WorldARControlsProps) {
  const isWebXRActive =
    sessionState === 'active-hit-test' || sessionState === 'active-no-hit-test';
  const canStartWebXR =
    capabilities.isSecureContext && capabilities.immersiveAr === 'supported';

  return (
    <section className="control-dock" aria-label="World AR Controls">
      {isWebXRActive ? (
        <>
          <div className="dock-header">
            <div>
              <span className="badge badge-success">
                REAL WEBXR — {sessionState === 'active-hit-test' ? 'HIT-TEST LIVE' : 'NO HIT-TEST'}
              </span>
              <p className="dock-hint">
                {sessionState === 'active-hit-test'
                  ? hitDetected
                    ? 'Surface detected! Tap the screen or press "Place at Reticle".'
                    : 'Move your phone slowly over a textured flat surface to detect a plane...'
                  : 'WebXR immersive-ar is active, but this device/session does not expose hit-test.'}
              </p>
            </div>
            <span className="count-pill">{xrAnchorCount} anchors</span>
          </div>

          <div className="pill-row" role="group" aria-label="Anchor Model Preset">
            {MODEL_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className={`pill-btn ${activePresetId === preset.id ? 'active' : ''}`}
                onClick={() => onSelectPreset(preset.id)}
              >
                <span
                  className="color-dot"
                  style={{ backgroundColor: preset.accentColor }}
                />
                {preset.name}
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
            <button type="button" className="btn-ghost" onClick={onClearAnchors}>
              Clear Anchors
            </button>
            <button type="button" className="btn-danger-sm" onClick={onExitWebXR}>
              Exit WebXR AR
            </button>
          </div>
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
                  ? 'This device reports WebXR immersive-ar support. Start a real WebXR session to probe live hit-test surface detection.'
                  : capabilities.immersiveAr === 'insecure-context'
                    ? 'Opened over plain HTTP on LAN. Mobile browsers disable WebXR & camera unless served over HTTPS (use npm run dev:https) or localhost. Showing a virtual ground-plane demo below.'
                    : 'This browser/device does not support WebXR immersive-ar (e.g., desktop browsers or iOS Safari). Showing a clearly labeled virtual ground-plane demo — not real World AR.'}
              </p>
            </div>
            <span className="count-pill">{fallbackCount} demo</span>
          </div>

          {sessionMessage && sessionState === 'error' && (
            <div className="alert-banner" role="alert">
              {sessionMessage}
            </div>
          )}

          <div className="pill-row" role="group" aria-label="Placement Model Preset">
            {MODEL_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className={`pill-btn ${activePresetId === preset.id ? 'active' : ''}`}
                onClick={() => onSelectPreset(preset.id)}
              >
                <span
                  className="color-dot"
                  style={{ backgroundColor: preset.accentColor }}
                />
                {preset.name}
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
            ) : (
              <button type="button" className="btn-disabled" disabled>
                WebXR World AR Unavailable
              </button>
            )}

            <button type="button" className="btn-ghost" onClick={onClearFallback}>
              Clear Demo Floor
            </button>
          </div>
        </>
      )}
    </section>
  );
}
