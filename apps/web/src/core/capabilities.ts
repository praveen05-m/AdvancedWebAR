import type {
  AnchorSupportStatus,
  CameraPermissionState,
  CapabilityReport,
  HitTestSupportStatus,
  SupportStatus,
} from '../shared/types';

function detectWebGL2(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) {
      return false;
    }
    const loseContext = gl.getExtension('WEBGL_lose_context');
    loseContext?.loseContext();
    return true;
  } catch {
    return false;
  }
}

function detectMobileDevice(ua: string): boolean {
  return /Android|iPhone|iPad|iPod|Mobile|Quest|Oculus/i.test(ua);
}

function hasHitTestPrototypeMethod(): boolean {
  return (
    typeof XRSession !== 'undefined' &&
    'requestHitTestSource' in XRSession.prototype
  );
}

function hasAnchorsPrototypeMethod(): boolean {
  return (
    (typeof XRHitTestResult !== 'undefined' &&
      'createAnchor' in XRHitTestResult.prototype) ||
    typeof XRAnchor !== 'undefined'
  );
}

async function queryCameraPermission(isSecureContext: boolean): Promise<{
  state: CameraPermissionState;
  detail: string;
}> {
  if (!isSecureContext) {
    return {
      state: 'insecure-context',
      detail: 'Camera API requires HTTPS or localhost.',
    };
  }

  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    return {
      state: 'unsupported',
      detail: 'navigator.mediaDevices.getUserMedia is not available.',
    };
  }

  if (navigator.permissions && navigator.permissions.query) {
    try {
      const status = await navigator.permissions.query({
        name: 'camera' as PermissionName,
      });
      if (
        status.state === 'granted' ||
        status.state === 'denied' ||
        status.state === 'prompt'
      ) {
        return {
          state: status.state,
          detail: `Permissions API reports "${status.state}".`,
        };
      }
    } catch {
      return {
        state: 'unknown',
        detail:
          'Permissions API does not expose camera state in this browser; use "Test Camera" to check.',
      };
    }
  }

  return {
    state: 'unknown',
    detail: 'Camera API is available; permission status has not been queried yet.',
  };
}

export async function detectCapabilities(): Promise<CapabilityReport> {
  const isSecureContext = Boolean(window.isSecureContext);
  const origin = window.location.origin;
  const userAgent = navigator.userAgent;
  const isMobileDevice = detectMobileDevice(userAgent);
  const hasWebGL2 = detectWebGL2();
  const hasNavigatorXR = 'xr' in navigator && Boolean(navigator.xr);
  const hitTestApiAvailable = hasHitTestPrototypeMethod();
  const anchorsApiAvailable = hasAnchorsPrototypeMethod();

  let immersiveAr: SupportStatus = 'unsupported';
  let hitTestStatus: HitTestSupportStatus = 'unsupported';
  let anchorsStatus: AnchorSupportStatus = 'unsupported';

  if (!isSecureContext) {
    immersiveAr = 'insecure-context';
    hitTestStatus = 'insecure-context';
    anchorsStatus = 'insecure-context';
  } else if (hasNavigatorXR && navigator.xr) {
    try {
      const supported = await navigator.xr.isSessionSupported('immersive-ar');
      immersiveAr = supported ? 'supported' : 'unsupported';
      if (supported) {
        hitTestStatus = hitTestApiAvailable
          ? 'api-available-unverified'
          : 'unsupported';
        anchorsStatus = anchorsApiAvailable
          ? 'api-available-unverified'
          : 'unsupported';
      } else {
        hitTestStatus = 'unsupported';
        anchorsStatus = 'unsupported';
      }
    } catch {
      immersiveAr = 'unsupported';
      hitTestStatus = 'unsupported';
      anchorsStatus = 'unsupported';
    }
  }

  const cameraResult = await queryCameraPermission(isSecureContext);

  return {
    isSecureContext,
    origin,
    hasWebGL2,
    hasNavigatorXR,
    immersiveAr,
    hitTestApiAvailable,
    hitTestStatus,
    anchorsApiAvailable,
    anchorsStatus,
    domOverlayStatus: 'unknown',
    cameraPermission: cameraResult.state,
    cameraDetail: cameraResult.detail,
    isMobileDevice,
    userAgent,
    checkedAt: new Date().toLocaleTimeString(),
  };
}

export async function checkCameraAccessNow(): Promise<{
  state: CameraPermissionState;
  detail: string;
}> {
  if (!window.isSecureContext) {
    return {
      state: 'insecure-context',
      detail: 'Cannot access camera on an insecure HTTP origin. Use HTTPS or localhost.',
    };
  }

  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    return {
      state: 'unsupported',
      detail: 'Camera capture API (getUserMedia) is unavailable in this browser.',
    };
  }

  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: 'environment' } },
      audio: false,
    });
    const trackLabel = stream.getVideoTracks()[0]?.label || 'Camera device';
    stream.getTracks().forEach((track) => track.stop());
    return {
      state: 'granted',
      detail: `Access granted (${trackLabel}). Stream immediately released.`,
    };
  } catch (error) {
    const err = error as DOMException;
    if (err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError') {
      return {
        state: 'denied',
        detail: 'Camera permission was denied by the user or browser policy.',
      };
    }
    if (err?.name === 'NotFoundError' || err?.name === 'DevicesNotFoundError') {
      return {
        state: 'unsupported',
        detail: 'No camera hardware was detected on this device.',
      };
    }
    return {
      state: 'unknown',
      detail: `Camera check failed: ${err?.message || 'Unknown error'}`,
    };
  }
}
