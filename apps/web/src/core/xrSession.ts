import type * as THREE from 'three';
import type { HitTestSupportStatus, WorldARSessionState } from '../shared/types';

export interface ActiveWorldXRHandle {
  session: XRSession;
  hitTestSource: XRHitTestSource | null;
  end: () => Promise<void>;
}

export interface StartWorldXROptions {
  gl: THREE.WebGLRenderer;
  overlayRoot: HTMLElement | null;
  onSessionStateChange: (state: WorldARSessionState, message?: string) => void;
  onHitTestStatusChange: (status: HitTestSupportStatus) => void;
  onSelect: () => void;
  onEnded: () => void;
}

export async function startWorldXRSession(
  options: StartWorldXROptions,
): Promise<ActiveWorldXRHandle | null> {
  const {
    gl,
    overlayRoot,
    onSessionStateChange,
    onHitTestStatusChange,
    onSelect,
    onEnded,
  } = options;

  if (!window.isSecureContext) {
    onSessionStateChange(
      'error',
      'WebXR requires a secure context (HTTPS or localhost).',
    );
    onHitTestStatusChange('insecure-context');
    return null;
  }

  if (!navigator.xr) {
    onSessionStateChange(
      'error',
      'WebXR (navigator.xr) is not available in this browser.',
    );
    onHitTestStatusChange('unsupported');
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
    return null;
  }

  const optionalFeatures: string[] = ['hit-test'];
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

  if (hitTestSource) {
    onHitTestStatusChange('confirmed');
    onSessionStateChange(
      'active-hit-test',
      'WebXR immersive-ar + hit-test active. Aim at a flat surface and tap to place.',
    );
  } else {
    onHitTestStatusChange('unsupported');
    onSessionStateChange(
      'active-no-hit-test',
      'WebXR immersive-ar is active, but hit-test is not supported by this session/device.',
    );
  }

  let cleanedUp = false;
  const cleanup = () => {
    if (cleanedUp) {
      return;
    }
    cleanedUp = true;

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
    session,
    hitTestSource,
    end: async () => {
      try {
        await session.end();
      } catch {
        cleanup();
      }
    },
  };
}
