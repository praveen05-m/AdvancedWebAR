import type * as THREE from 'three';
import type {
  AnchorSupportStatus,
  HitTestSupportStatus,
  WebXRSessionPurpose,
  WebXRSessionState,
} from '../shared/types';

export interface ActiveWorldXRHandle {
  purpose: WebXRSessionPurpose;
  session: XRSession;
  hitTestSource: XRHitTestSource | null;
  anchorsSupported: boolean;
  domOverlaySupported: boolean;
  anchors: Map<string, XRAnchor>;
  createPersistentAnchor: (
    anchorId: string,
    hitResult?: XRHitTestResult,
  ) => Promise<XRAnchor | null>;
  deleteAnchor: (anchorId: string) => void;
  clearAnchors: () => void;
  end: () => Promise<void>;
}

export interface StartWorldXROptions {
  purpose: WebXRSessionPurpose;
  gl: THREE.WebGLRenderer;
  overlayRoot: HTMLElement | null;
  onSessionStateChange: (state: WebXRSessionState, message?: string) => void;
  onHitTestStatusChange: (status: HitTestSupportStatus) => void;
  onAnchorStatusChange?: (status: AnchorSupportStatus) => void;
  onDomOverlayStatusChange?: (status: 'confirmed' | 'unsupported') => void;
  onSelect: () => void;
  onEnded: () => void;
}

type XRSessionWithFeatures = XRSession & {
  enabledFeatures?: string[];
  domOverlayState?: { type?: string };
};

export async function startWorldXRSession(
  options: StartWorldXROptions,
): Promise<ActiveWorldXRHandle | null> {
  const {
    purpose,
    gl,
    overlayRoot,
    onSessionStateChange,
    onHitTestStatusChange,
    onAnchorStatusChange,
    onDomOverlayStatusChange,
    onSelect,
    onEnded,
  } = options;

  if (!window.isSecureContext) {
    onSessionStateChange(
      'error',
      'WebXR requires a secure context (HTTPS or localhost).',
    );
    onHitTestStatusChange('insecure-context');
    onAnchorStatusChange?.('insecure-context');
    return null;
  }

  if (!navigator.xr) {
    onSessionStateChange(
      'error',
      'WebXR (navigator.xr) is not available in this browser.',
    );
    onHitTestStatusChange('unsupported');
    onAnchorStatusChange?.('unsupported');
    return null;
  }

  onSessionStateChange('requesting', 'Checking immersive-ar availability...');

  let supported = false;
  try {
    supported = await navigator.xr.isSessionSupported('immersive-ar');
  } catch {
    supported = false;
  }

  if (!supported) {
    onSessionStateChange(
      'error',
      'WebXR immersive-ar is not supported on this browser/device.',
    );
    onHitTestStatusChange('unsupported');
    onAnchorStatusChange?.('unsupported');
    return null;
  }

  const optionalFeatures: string[] = ['hit-test', 'anchors'];
  if (overlayRoot) {
    optionalFeatures.push('dom-overlay');
  }

  const sessionInit: XRSessionInit = {
    requiredFeatures: ['local'],
    optionalFeatures,
    ...(overlayRoot ? { domOverlay: { root: overlayRoot } } : {}),
  };

  let session: XRSession;
  try {
    session = await navigator.xr.requestSession('immersive-ar', sessionInit);
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : 'Unable to start WebXR immersive-ar session.';
    onSessionStateChange('error', message);
    return null;
  }

  const previousClearAlpha = gl.getClearAlpha();
  gl.xr.enabled = true;
  gl.xr.setReferenceSpaceType('local');
  gl.setClearAlpha(0);

  await gl.xr.setSession(session);

  const extendedSession = session as XRSessionWithFeatures;
  const enabledFeatures = extendedSession.enabledFeatures ?? [];
  const domOverlaySupported = Boolean(
    extendedSession.domOverlayState || enabledFeatures.includes('dom-overlay'),
  );
  onDomOverlayStatusChange?.(domOverlaySupported ? 'confirmed' : 'unsupported');

  let hitTestSource: XRHitTestSource | null = null;
  try {
    if (typeof session.requestHitTestSource === 'function') {
      const viewerSpace = await session.requestReferenceSpace('viewer');
      hitTestSource =
        (await session.requestHitTestSource({ space: viewerSpace })) ?? null;
    }
  } catch {
    hitTestSource = null;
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
        ? 'WebXR immersive-ar + hit-test + persistent anchors active.'
        : 'WebXR immersive-ar + hit-test active (static world poses; XRAnchor unsupported).',
    );
  } else {
    onHitTestStatusChange('unsupported');
    onSessionStateChange(
      'active-no-hit-test',
      'WebXR immersive-ar is active, but hit-test is not supported by this session/device.',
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
  ): Promise<XRAnchor | null> => {
    if (!hitResult || typeof hitResult.createAnchor !== 'function') {
      return null;
    }
    try {
      const anchor = await hitResult.createAnchor();
      if (anchor) {
        anchors.set(anchorId, anchor);
        onAnchorStatusChange?.('confirmed');
        return anchor;
      }
      return null;
    } catch {
      onAnchorStatusChange?.('unsupported');
      return null;
    }
  };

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

    session.removeEventListener('select', handleSelect);
    session.removeEventListener('end', handleEnd);
    gl.setClearAlpha(previousClearAlpha);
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
