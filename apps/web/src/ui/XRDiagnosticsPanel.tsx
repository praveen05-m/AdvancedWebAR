import { useState } from 'react';
import {
  formatXRDiagnosticReport,
  type XRDiagnosticStep,
} from '../core/xrDiagnostics';

export interface XRDiagnosticsPanelProps {
  isOpen: boolean;
  steps: XRDiagnosticStep[];
  origin: string;
  browserLabel: string;
  userAgent: string;
  mode: string;
  sessionState: string;
  onToggle: () => void;
}

function statusBadgeText(status: XRDiagnosticStep['status']): string {
  switch (status) {
    case 'pass':
      return 'PASS';
    case 'fail':
      return 'FAIL';
    case 'running':
      return 'RUN';
    default:
      return 'WAIT';
  }
}

export function XRDiagnosticsPanel({
  isOpen,
  steps,
  origin,
  browserLabel,
  userAgent,
  mode,
  sessionState,
  onToggle,
}: XRDiagnosticsPanelProps) {
  const [copyFeedback, setCopyFeedback] = useState('');

  const failedStep = steps.find((s) => s.status === 'fail') ?? null;
  const passedCount = steps.filter((s) => s.status === 'pass').length;

  const handleCopy = async () => {
    const report = formatXRDiagnosticReport(steps, {
      origin,
      browserLabel,
      userAgent,
      mode,
      sessionState,
    });
    try {
      await navigator.clipboard.writeText(report);
      setCopyFeedback('Copied!');
      window.setTimeout(() => setCopyFeedback(''), 2000);
    } catch {
      setCopyFeedback('Copy blocked — screenshot trace below');
      window.setTimeout(() => setCopyFeedback(''), 3000);
    }
  };

  if (!isOpen) {
    return null;
  }

  return (
    <aside
      id="xr-diagnostics-panel"
      className="xr-diag-panel"
      aria-label="World AR 17-Step Runtime Diagnostics"
    >
      <div className="xr-diag-header">
        <div>
          <h2>WebXR Runtime Trace ({passedCount}/17 PASS)</h2>
          <span className="timestamp">
            {failedStep
              ? `Failed at Step ${failedStep.id}: ${failedStep.label}`
              : `State: ${sessionState}`}
          </span>
        </div>
        <div className="xr-diag-actions">
          <button
            type="button"
            className="btn-ghost-sm"
            onClick={() => void handleCopy()}
          >
            {copyFeedback || 'Copy Log'}
          </button>
          <button type="button" className="btn-ghost-sm" onClick={onToggle}>
            Hide
          </button>
        </div>
      </div>

      {failedStep && (
        <div className="alert-banner" role="alert">
          <strong>
            Step {failedStep.id} FAILED ({failedStep.label}):
          </strong>{' '}
          {failedStep.error ?? failedStep.detail}
        </div>
      )}

      <ol className="xr-diag-list">
        {steps.map((step) => (
          <li key={step.id} className={`xr-diag-row xr-diag-${step.status}`}>
            <span className="xr-diag-num">{step.id}.</span>
            <span className={`xr-diag-pill xr-diag-pill-${step.status}`}>
              {statusBadgeText(step.status)}
            </span>
            <div className="xr-diag-content">
              <div className="xr-diag-title">
                <strong>{step.label}</strong>
                {step.updatedAt && (
                  <span className="xr-diag-time">{step.updatedAt}</span>
                )}
              </div>
              <div className="xr-diag-detail">{step.detail}</div>
            </div>
          </li>
        ))}
      </ol>
    </aside>
  );
}
