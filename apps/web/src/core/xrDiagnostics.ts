export type XRDiagnosticStepId =
  | 1
  | 2
  | 3
  | 4
  | 5
  | 6
  | 7
  | 8
  | 9
  | 10
  | 11
  | 12
  | 13
  | 14
  | 15
  | 16
  | 17;

export type XRDiagnosticStepStatus = 'pending' | 'running' | 'pass' | 'fail';

export interface XRDiagnosticStep {
  id: XRDiagnosticStepId;
  label: string;
  status: XRDiagnosticStepStatus;
  detail: string;
  error?: string;
  updatedAt?: string;
}

export const XR_DIAGNOSTIC_STEP_DEFS: ReadonlyArray<{
  id: XRDiagnosticStepId;
  label: string;
}> = [
  { id: 1, label: 'Button click received' },
  { id: 2, label: 'navigator.xr available' },
  { id: 3, label: 'immersive-ar supported' },
  { id: 4, label: 'requestSession() started' },
  { id: 5, label: 'requestSession() succeeded/failed' },
  { id: 6, label: 'XRSession mode' },
  { id: 7, label: 'environmentBlendMode' },
  { id: 8, label: 'referenceSpace creation' },
  { id: 9, label: 'WebGL XR session attached' },
  { id: 10, label: 'hit-test source created' },
  { id: 11, label: 'XRFrame received' },
  { id: 12, label: 'hit-test results received' },
  { id: 13, label: 'reticle visible' },
  { id: 14, label: 'anchor creation attempted' },
  { id: 15, label: 'anchor creation succeeded/failed' },
  { id: 16, label: 'anchor pose update' },
  { id: 17, label: '3D object rendered' },
];

export function createInitialXRDiagnosticSteps(): XRDiagnosticStep[] {
  return XR_DIAGNOSTIC_STEP_DEFS.map((def) => ({
    id: def.id,
    label: def.label,
    status: 'pending',
    detail: 'Not reached yet',
  }));
}

export function updateXRDiagnosticStep(
  steps: XRDiagnosticStep[],
  id: XRDiagnosticStepId,
  status: XRDiagnosticStepStatus,
  detail: string,
  error?: string,
): XRDiagnosticStep[] {
  const updatedAt = new Date().toLocaleTimeString();
  return steps.map((step) =>
    step.id === id
      ? {
          ...step,
          status,
          detail,
          error: error ?? (status === 'fail' ? detail : undefined),
          updatedAt,
        }
      : step,
  );
}

export function formatXRDiagnosticReport(
  steps: XRDiagnosticStep[],
  meta: {
    origin: string;
    browserLabel: string;
    userAgent: string;
    mode: string;
    sessionState: string;
  },
): string {
  const lines: string[] = [
    '=== AdvancedWebAR WebXR Diagnostic Trace ===',
    `Timestamp: ${new Date().toISOString()}`,
    `Origin: ${meta.origin}`,
    `Browser: ${meta.browserLabel}`,
    `Mode: ${meta.mode} | SessionState: ${meta.sessionState}`,
    `UA: ${meta.userAgent}`,
    '',
  ];

  for (const step of steps) {
    const tag = step.status.toUpperCase().padEnd(7, ' ');
    const time = step.updatedAt ? ` [${step.updatedAt}]` : '';
    const errSuffix = step.error && step.error !== step.detail ? ` | ERROR: ${step.error}` : '';
    lines.push(`${String(step.id).padStart(2, ' ')}. [${tag}] ${step.label}${time}: ${step.detail}${errSuffix}`);
  }

  return lines.join('\n');
}
