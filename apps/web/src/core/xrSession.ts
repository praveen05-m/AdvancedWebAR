import type * as THREE from 'three';
import type {
  AnchorSupportStatus,
  HitTestSupportStatus,
  WebXRSessionPurpose,
  WebXRSessionState,
} from '../shared/types';
import type {
  XRDiagnosticStepId,
  XRDiagnosticStepStatus,
} from './xrDiagnostics';

export type XRDiagnosticReporter = (
  id: XRDiagnosticStepId,
  status: XRDiagnosticStepStatus,
  detail: string,
  error?: string,
) => void;

export interface ActiveWorldXRHandle {
  purpose: WebXRSessionPurpose;
  session: XRSession;
  hitTestSource: XRHitTestSource | null;
  anchorsSupported: boolean;
  domOverlaySupported: boolean;
  environmentBlendMode: 'unknown' | 'opaque' | 'additive' | 'alpha-blend';
  anchors: Map<string, XRAnchor>;
  createPersistentAnchor: (
    anchorId: string,
    hitResult?: XRHitTestResult,
    xrFrame?: XRFrame,
    referenceSpace?: XRReferenceSpace,
    poseTransform?: XRRigidTransform,
  ) => Promise<XRAnchor | null>;
  deleteAnchor: (anchorId: string) => void;
  clearAnchors: () => void;
  end: () => Promise<void>;
}

export interface StartWorldXROptions {
  purpose: WebXRSessionPurpose;
  gl: THREE.WebGLRenderer;
  scene?: THREE.Scene | null;
  overlayRoot: HTMLElement | null;
  onSessionStateChange: (state: WebXRSessionState, message?: string) => void;
  onHitTestStatusChange: (status: HitTestSupportStatus) => void;
  onAnchorStatusChange?: (status: AnchorSupportStatus) => void;
  onDomOverlayStatusChange?: (status: 'confirmed' | 'unsupported') => void;
  onBlendModeChange?: (
    mode: 'unknown' | 'opaque' | 'additive' | 'alpha-blend',
  ) => void;
  onDiagnosticStep?: XRDiagnosticReporter;
  onSelect: () => void;
  onEnded: () => void;
}

type XRSessionWithFeatures = XRSession & {
  enabledFeatures?: string[];
  domOverlayState?: { type?: string };
  environmentBlendMode?: 'opaque' | 'additive' | 'alpha-blend';
};

function formatXRError(error: unknown, fallback: string): string {
  if (error instanceof DOMException || error instanceof Error) {
    const name = error.name || 'Error';
    const msg = error.message || fallback;
    if (name === 'NotSupportedError') {
      return `WebXR NotSupportedError: ${msg}. Verify you are using Google Chrome on an ARCore-supported Android device with "Google Play Services for AR" installed/updated.`;
    }
    if (name === 'SecurityError') {
      return `WebXR SecurityError: ${msg}. Ensure this page is opened directly over HTTPS in Chrome (not inside an embedded WebView) and tap the AR button directly.`;
    }
    if (name === 'NotAllowedError') {
      return `WebXR NotAllowedError: ${msg}. Allow Camera & AR permissions for this site in Chrome Site Settings and try again.`;
    }
    return `${name}: ${msg}`;
  }
  return fallback;
}

export async function startWorldXRSession(
  options: StartWorldXROptions,
): Promise<ActiveWorldXRHandle | null> {
  const {
    purpose,
    gl,
    scene,
    overlayRoot,
    onSessionStateChange,
    onHitTestStatusChange,
    onAnchorStatusChange,
    onDomOverlayStatusChange,
    onBlendModeChange,
    onDiagnosticStep,
    onSelect,
    onEnded,
  } = options;

  const reportStep = (
    id: XRDiagnosticStepId,
    status: XRDiagnosticStepStatus,
    detail: string,
    error?: string,
  ) => {
    onDiagnosticStep?.(id, status, detail, error);
  };

  if (!window.isSecureContext) {
    const msg = 'WebXR requires a secure context (HTTPS or localhost).';
    reportStep(2, 'fail', msg, msg);
    onSessionStateChange('error', msg);
    onHitTestStatusChange('insecure-context');
    onAnchorStatusChange?.('insecure-context');
    return null;
  }

  if (!navigator.xr) {
    const msg =
      'WebXR (navigator.xr) is not available in this browser. Open this HTTPS link in Google Chrome on Android.';
    reportStep(2, 'fail', 'navigator.xr is missing', msg);
    onSessionStateChange('error', msg);
    onHitTestStatusChange('unsupported');
    onAnchorStatusChange?.('unsupported');
    return null;
  }

  reportStep(2, 'pass', 'navigator.xr is available');

  // Call requestSession() IMMEDIATELY inside the user gesture without awaiting
  // isSessionSupported() first — awaiting another async IPC call beforehand can
  // expire transient user activation on Android Chrome and throw SecurityError.
  onSessionStateChange('requesting', 'Requesting WebXR immersive-ar camera session...');

  // Keep all extended capabilities in optionalFeatures (no rigid requiredFeatures)
  // so Android Chrome never rejects session creation over a single optional feature.
  const optionalFeatures: string[] = [
    'local',
    'local-floor',
    'hit-test',
    'anchors',
  ];
  if (overlayRoot) {
    optionalFeatures.push('dom-overlay');
  }

  const sessionInit: XRSessionInit = {
    optionalFeatures,
    ...(overlayRoot ? { domOverlay: { root: overlayRoot } } : {}),
  };

  reportStep(
    4,
    'running',
    `Calling navigator.xr.requestSession("immersive-ar", { optionalFeatures: [${optionalFeatures.join(', ')}], domOverlay: ${Boolean(overlayRoot)} })`,
  );

  let session: XRSession;
  try {
    session = await navigator.xr.requestSession('immersive-ar', sessionInit);
  } catch (error) {
    const rawError =
      error instanceof DOMException || error instanceof Error
        ? `${error.name}: ${error.message}`
        : String(error);
    const message = formatXRError(
      error,
      'Unable to start WebXR immersive-ar session.',
    );
    reportStep(4, 'pass', 'requestSession("immersive-ar") invoked');
    reportStep(5, 'fail', rawError, message);
    onSessionStateChange('error', message);
    if (error instanceof DOMException && error.name === 'NotSupportedError') {
      onHitTestStatusChange('unsupported');
      onAnchorStatusChange?.('unsupported');
    }
    return null;
  }

  const extendedSession = session as XRSessionWithFeatures;
  const enabledFeatures = extendedSession.enabledFeatures ?? [];
  const environmentBlendMode = extendedSession.environmentBlendMode ?? 'unknown';
  const domOverlayType = extendedSession.domOverlayState?.type ?? 'none';

  reportStep(4, 'pass', 'requestSession("immersive-ar") invoked');
  reportStep(
    5,
    'pass',
    `Session granted. enabledFeatures=[${enabledFeatures.join(', ') || 'not exposed'}]`,
  );
  reportStep(
    6,
    'pass',
    `mode=immersive-ar | purpose=${purpose} | domOverlay=${domOverlayType}`,
  );
  reportStep(
    7,
    environmentBlendMode === 'opaque' ? 'fail' : 'pass',
    `environmentBlendMode=${environmentBlendMode}`,
    environmentBlendMode === 'opaque'
      ? 'environmentBlendMode is "opaque" (no camera passthrough).'
      : undefined,
  );

  // Clear Three.js scene background and renderer alpha BEFORE attaching the XR
  // session so the first WebXR frame never paints an opaque color over the camera feed.
  const previousClearAlpha = gl.getClearAlpha();
  const previousBackground = scene ? scene.background : null;
  if (scene) {
    scene.background = null;
  }
  gl.xr.enabled = true;
  gl.setClearColor?.(0x000000, 0);
  gl.setClearAlpha(0);

  // Probe supported reference space BEFORE calling gl.xr.setSession(session)
  // so Three.js WebXRManager attaches listeners and layers exactly once.
  const refSpaceOrder: XRReferenceSpaceType[] = [
    'local',
    'local-floor',
    'viewer',
  ];
  let chosenRefSpace: XRReferenceSpaceType = 'local';
  let foundRefSpace = false;
  const refSpaceFailures: string[] = [];

  reportStep(8, 'running', 'Probing referenceSpace (local -> local-floor -> viewer)...');

  if (typeof session.requestReferenceSpace === 'function') {
    for (const candidate of refSpaceOrder) {
      try {
        await session.requestReferenceSpace(candidate);
        chosenRefSpace = candidate;
        foundRefSpace = true;
        break;
      } catch (err) {
        const errText =
          err instanceof Error ? `${err.name}: ${err.message}` : String(err);
        refSpaceFailures.push(`${candidate}(${errText})`);
      }
    }
  } else {
    foundRefSpace = true;
  }

  if (foundRefSpace) {
    reportStep(
      8,
      'pass',
      `Created "${chosenRefSpace}" referenceSpace${refSpaceFailures.length > 0 ? ` (skipped: ${refSpaceFailures.join('; ')})` : ''}`,
    );
  } else {
    const errMsg = `All referenceSpace types failed: ${refSpaceFailures.join('; ')}`;
    reportStep(8, 'fail', errMsg, errMsg);
  }

  let sessionAttached = false;
  let attachError: unknown = null;

  if (foundRefSpace) {
    reportStep(9, 'running', `Attaching gl.xr.setSession(session) with "${chosenRefSpace}"...`);
    try {
      gl.xr.setReferenceSpaceType(chosenRefSpace);
      await gl.xr.setSession(session);
      sessionAttached = true;
      const contextAttrs =
        typeof gl.getContext === 'function'
          ? gl.getContext()?.getContextAttributes?.()
          : null;
      const xrCompat = (contextAttrs as { xrCompatible?: boolean } | null)
        ?.xrCompatible;
      reportStep(
        9,
        'pass',
        `gl.xr.setSession OK | isPresenting=${String(gl.xr.isPresenting)} | xrCompatible=${String(xrCompat ?? 'unknown')}`,
      );
    } catch (err) {
      attachError = err;
      const rawErr =
        err instanceof Error ? `${err.name}: ${err.message}` : String(err);
      reportStep(9, 'fail', rawErr, rawErr);
    }
  } else {
    attachError = new DOMException(
      'None of local, local-floor, or viewer XRReferenceSpaces were supported by this session.',
      'NotSupportedError',
    );
  }

  if (!sessionAttached) {
    if (scene) {
      scene.background = previousBackground;
    }
    gl.setClearAlpha(previousClearAlpha);
    try {
      await session.end();
    } catch {
      // Ignore secondary cleanup errors.
    }
    onSessionStateChange(
      'error',
      formatXRError(
        attachError,
        'WebXR session opened, but attaching the Three.js WebGL2 renderer failed.',
      ),
    );
    return null;
  }

  onBlendModeChange?.(environmentBlendMode);

  const domOverlaySupported = Boolean(
    extendedSession.domOverlayState || enabledFeatures.includes('dom-overlay'),
  );
  onDomOverlayStatusChange?.(domOverlaySupported ? 'confirmed' : 'unsupported');

  let hitTestSource: XRHitTestSource | null = null;
  let hitTestErrorDetail = '';
  reportStep(10, 'running', 'Requesting viewer referenceSpace + XRHitTestSource...');
  try {
    if (typeof session.requestHitTestSource === 'function') {
      const viewerSpace = await session.requestReferenceSpace('viewer');
      hitTestSource =
        (await session.requestHitTestSource({ space: viewerSpace })) ?? null;
      if (hitTestSource) {
        reportStep(10, 'pass', 'XRHitTestSource created on viewer space');
      } else {
        hitTestErrorDetail = ' (requestHitTestSource returned null)';
        reportStep(
          10,
          'fail',
          'session.requestHitTestSource returned null',
          'session.requestHitTestSource returned null',
        );
      }
    } else {
      hitTestErrorDetail = ' (session.requestHitTestSource unavailable)';
      reportStep(
        10,
        'fail',
        'session.requestHitTestSource is not a function',
        'session.requestHitTestSource is not a function',
      );
    }
  } catch (err) {
    hitTestSource = null;
    const rawErr =
      err instanceof Error ? `${err.name}: ${err.message}` : String(err);
    hitTestErrorDetail = ` (${rawErr})`;
    reportStep(10, 'fail', rawErr, rawErr);
  }

  const anchorsSupported = Boolean(
    enabledFeatures.includes('anchors') ||
      (typeof XRHitTestResult !== 'undefined' &&
        'createAnchor' in XRHitTestResult.prototype),
  );
  onAnchorStatusChange?.(anchorsSupported ? 'confirmed' : 'unsupported');

  if (hitTestSource) {
    onHitTestStatusChange('confirmed');
    onSessionStateChange(
      'active-hit-test',
      anchorsSupported
        ? `WebXR immersive-ar + hit-test + persistent anchors active (${chosenRefSpace}).`
        : `WebXR immersive-ar + hit-test active (${chosenRefSpace}; static world poses, XRAnchor unsupported).`,
    );
  } else {
    onHitTestStatusChange('unsupported');
    onSessionStateChange(
      'active-no-hit-test',
      `WebXR immersive-ar is active, but hit-test is not supported by this session/device${hitTestErrorDetail}.`,
    );
  }

  const anchors = new Map<string, XRAnchor>();

  const deleteAnchor = (anchorId: string) => {
    const existing = anchors.get(anchorId);
    if (existing) {
      try {
        existing.delete();
      } catch {
        // Ignore deletion errors if session already ended.
      }
      anchors.delete(anchorId);
    }
  };

  const clearAnchors = () => {
    for (const anchorId of Array.from(anchors.keys())) {
      deleteAnchor(anchorId);
    }
  };

  const createPersistentAnchor = async (
    anchorId: string,
    hitResult?: XRHitTestResult,
    xrFrame?: XRFrame,
    referenceSpace?: XRReferenceSpace,
    poseTransform?: XRRigidTransform,
  ): Promise<XRAnchor | null> => {
    let anchor: XRAnchor | null | undefined = null;
    let sawNotSupported = false;
    let methodUsed = '';
    const errors: string[] = [];

    reportStep(
      14,
      'pass',
      `Attempting XRAnchor "${anchorId}" (hitResult.createAnchor=${typeof hitResult?.createAnchor === 'function'}, xrFrame.createAnchor=${typeof (xrFrame as XRFrame & { createAnchor?: unknown })?.createAnchor === 'function'})`,
    );

    // 1. Prefer plane-attached XRHitTestResult.createAnchor() when available.
    if (hitResult && typeof hitResult.createAnchor === 'function') {
      try {
        anchor = await hitResult.createAnchor();
        if (anchor) {
          methodUsed = 'hitResult.createAnchor()';
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'NotSupportedError') {
          sawNotSupported = true;
        }
        const errText =
          err instanceof Error ? `${err.name}: ${err.message}` : String(err);
        errors.push(`hitResult.createAnchor: ${errText}`);
        anchor = null;
      }
    }

    // 2. Fall back to free-space XRFrame.createAnchor(poseTransform, referenceSpace)
    // when hitResult.createAnchor() is absent or rejected on a feature-point hit.
    if (
      !anchor &&
      xrFrame &&
      referenceSpace &&
      poseTransform &&
      typeof (
        xrFrame as XRFrame & {
          createAnchor?: (
            pose: XRRigidTransform,
            space: XRSpace,
          ) => Promise<XRAnchor>;
        }
      ).createAnchor === 'function'
    ) {
      try {
        anchor = await (
          xrFrame as XRFrame & {
            createAnchor: (
              pose: XRRigidTransform,
              space: XRSpace,
            ) => Promise<XRAnchor>;
          }
        ).createAnchor(poseTransform, referenceSpace);
        if (anchor) {
          methodUsed = 'xrFrame.createAnchor()';
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'NotSupportedError') {
          sawNotSupported = true;
        }
        const errText =
          err instanceof Error ? `${err.name}: ${err.message}` : String(err);
        errors.push(`xrFrame.createAnchor: ${errText}`);
        anchor = null;
      }
    }

    if (anchor) {
      anchors.set(anchorId, anchor);
      onAnchorStatusChange?.('confirmed');
      reportStep(
        15,
        'pass',
        `XRAnchor created via ${methodUsed} (active anchors=${anchors.size})${errors.length > 0 ? ` | fallback after: ${errors.join('; ')}` : ''}`,
      );
      return anchor;
    }

    const failMsg =
      errors.length > 0
        ? errors.join(' ; ')
        : 'Anchor API unavailable on hitResult/xrFrame (falling back to static hit-test pose).';
    reportStep(15, 'fail', failMsg, failMsg);

    if (sawNotSupported && !anchorsSupported) {
      onAnchorStatusChange?.('unsupported');
    }
    return null;
  };

  // Prevent taps on interactive HUD controls inside DOM Overlay from firing WebXR `select`
  const handleBeforeXRSelect = (event: Event) => {
    const target = event.target;
    if (
      target instanceof Element &&
      target.closest(
        '.top-bar, .debug-panel, .xr-diag-panel, .control-dock, .info-card, .modal-sheet, button, input, select, textarea, label',
      )
    ) {
      event.preventDefault();
    }
  };

  overlayRoot?.addEventListener('beforexrselect', handleBeforeXRSelect);

  let cleanedUp = false;
  const cleanup = () => {
    if (cleanedUp) {
      return;
    }
    cleanedUp = true;

    clearAnchors();

    if (hitTestSource) {
      try {
        hitTestSource.cancel();
      } catch {
        // Ignore cancel errors if session already tore down.
      }
      hitTestSource = null;
    }

    overlayRoot?.removeEventListener('beforexrselect', handleBeforeXRSelect);
    session.removeEventListener('select', handleSelect);
    session.removeEventListener('end', handleEnd);
    if (scene) {
      scene.background = previousBackground;
    }
    gl.setClearAlpha(previousClearAlpha);
    onBlendModeChange?.('unknown');
    onSessionStateChange('idle');
    onEnded();
  };

  const handleSelect = () => {
    onSelect();
  };

  const handleEnd = () => {
    cleanup();
  };

  session.addEventListener('select', handleSelect);
  session.addEventListener('end', handleEnd);

  return {
    purpose,
    session,
    hitTestSource,
    anchorsSupported,
    domOverlaySupported,
    environmentBlendMode,
    anchors,
    createPersistentAnchor,
    deleteAnchor,
    clearAnchors,
    end: async () => {
      try {
        await session.end();
      } catch {
        cleanup();
      }
    },
  };
}
