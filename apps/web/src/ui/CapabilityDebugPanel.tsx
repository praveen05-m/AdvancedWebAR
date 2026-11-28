import type {
  ARMode,
  CapabilityReport,
  HitTestSupportStatus,
  SupportStatus,
  WorldARSessionState,
} from '../shared/types';

export interface CapabilityDebugPanelProps {
  isOpen: boolean;
  mode: ARMode;
  worldSessionState: WorldARSessionState;
  capabilities: CapabilityReport;
  isCheckingCamera: boolean;
  onRecheck: () => void;
  onTestCamera: () => void;
}

function formatSupport(status: SupportStatus): { label: string; tone: string } {
  switch (status) {
    case 'supported':
      return { label: 'Supported', tone: 'ok' };
    case 'insecure-context':
      return { label: 'Blocked (HTTP)', tone: 'warn' };
    case 'checking':
      return { label: 'Checking...', tone: 'muted' };
    default:
      return { label: 'Unsupported', tone: 'bad' };
  }
}

function formatHitTest(status: HitTestSupportStatus): {
  label: string;
  tone: string;
} {
  switch (status) {
    case 'confirmed':
      return { label: 'Confirmed (Session)', tone: 'ok' };
    case 'api-available-unverified':
      return { label: 'API Present (Unverified)', tone: 'info' };
    case 'insecure-context':
      return { label: 'Blocked (HTTP)', tone: 'warn' };
    case 'checking':
      return { label: 'Checking...', tone: 'muted' };
    default:
      return { label: 'Unsupported', tone: 'bad' };
  }
}

function formatCameraTone(state: CapabilityReport['cameraPermission']): string {
  switch (state) {
    case 'granted':
      return 'ok';
    case 'prompt':
    case 'unknown':
      return 'info';
    case 'insecure-context':
      return 'warn';
    case 'denied':
    case 'unsupported':
      return 'bad';
    default:
      return 'muted';
  }
}

export function CapabilityDebugPanel({
  isOpen,
  mode,
  worldSessionState,
  capabilities,
  isCheckingCamera,
  onRecheck,
  onTestCamera,
}: CapabilityDebugPanelProps) {
  if (!isOpen) {
    return null;
  }

  const immersiveArInfo = formatSupport(capabilities.immersiveAr);
  const hitTestInfo = formatHitTest(capabilities.hitTestStatus);
  const modeLabel =
    mode === 'model-ar'
      ? 'Model AR (R3F Interactive Stage)'
      : worldSessionState === 'active-hit-test'
        ? 'World AR (Real WebXR + Hit-Test)'
        : worldSessionState === 'active-no-hit-test'
          ? 'World AR (Real WebXR, No Hit-Test)'
          : 'World AR (Non-WebXR Demo Fallback)';

  return (
    <aside
      id="capability-debug-panel"
      className="debug-panel"
      aria-label="AR Capabilities and Diagnostics"
    >
      <div className="debug-header">
        <h2>Capabilities &amp; Debug</h2>
        <span className="timestamp">Checked {capabilities.checkedAt}</span>
      </div>

      <dl className="debug-grid">
        <div className="debug-row">
          <dt>Active Mode</dt>
          <dd className="tone-info">{modeLabel}</dd>
        </div>

        <div className="debug-row">
          <dt>Secure Context</dt>
          <dd className={capabilities.isSecureContext ? 'tone-ok' : 'tone-warn'}>
            {capabilities.isSecureContext ? 'Yes (HTTPS / localhost)' : 'No (HTTP LAN)'}
          </dd>
        </div>

        <div className="debug-row">
          <dt>WebGL 2</dt>
          <dd className={capabilities.hasWebGL2 ? 'tone-ok' : 'tone-bad'}>
            {capabilities.hasWebGL2 ? 'Available' : 'Unavailable'}
          </dd>
        </div>

        <div className="debug-row">
          <dt>WebXR API</dt>
          <dd className={capabilities.hasNavigatorXR ? 'tone-ok' : 'tone-bad'}>
            {capabilities.hasNavigatorXR ? 'navigator.xr present' : 'Missing'}
          </dd>
        </div>

        <div className="debug-row">
          <dt>immersive-ar</dt>
          <dd className={`tone-${immersiveArInfo.tone}`}>
            {immersiveArInfo.label}
          </dd>
        </div>

        <div className="debug-row">
          <dt>hit-test</dt>
          <dd className={`tone-${hitTestInfo.tone}`}>{hitTestInfo.label}</dd>
        </div>

        <div className="debug-row">
          <dt>Camera Permission</dt>
          <dd className={`tone-${formatCameraTone(capabilities.cameraPermission)}`}>
            {capabilities.cameraPermission}
          </dd>
        </div>
      </dl>

      <p className="debug-note">{capabilities.cameraDetail}</p>
      <p className="debug-meta">
        Origin: <code>{capabilities.origin}</code>
      </p>

      <div className="debug-actions">
        <button
          type="button"
          className="btn-ghost-sm"
          disabled={isCheckingCamera}
          onClick={onTestCamera}
        >
          {isCheckingCamera ? 'Checking...' : 'Test Camera Permission'}
        </button>
        <button type="button" className="btn-ghost-sm" onClick={onRecheck}>
          Re-check
        </button>
      </div>
    </aside>
  );
}
