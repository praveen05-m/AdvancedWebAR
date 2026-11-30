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

function detectBrowserEnvironment(ua: string): {
  isAndroid: boolean;
  isAndroidChrome: boolean;
  browserLabel: string;
} {
  const isAndroid = /Android/i.test(ua);
  const isIOS = /iPhone|iPad|iPod/i.test(ua);
  const isWebView =
    /;\s*wv\)|FBAN|FBAV|Instagram|Line\/|MicroMessenger|WhatsApp|Twitter/i.test(
      ua,
    );
  const isSamsung = /SamsungBrowser/i.test(ua);
  const isFirefox = /Firefox|FxiOS/i.test(ua);
  const isEdge = /EdgA|Edg\//i.test(ua);
  const isOpera = /OPR\//i.test(ua);
  const isMiBrowser = /MiuiBrowser|XiaoMi/i.test(ua);
  const isChrome =
    /Chrome\//i.test(ua) &&
    !isWebView &&
    !isSamsung &&
    !isEdge &&
    !isOpera &&
    !isMiBrowser;

  if (isAndroid) {
    if (isWebView) {
      return {
        isAndroid: true,
        isAndroidChrome: false,
        browserLabel: 'Android In-App WebView (Open in Chrome for WebXR)',
      };
    }
    if (isSamsung) {
      return {
        isAndroid: true,
        isAndroidChrome: false,
        browserLabel: 'Samsung Internet (Android)',
      };
    }
    if (isFirefox) {
      return {
        isAndroid: true,
        isAndroidChrome: false,
        browserLabel: 'Firefox for Android (No WebXR AR)',
      };
    }
    if (isMiBrowser) {
      return {
        isAndroid: true,
        isAndroidChrome: false,
        browserLabel: 'Mi Browser (Open in Chrome for WebXR)',
      };
    }
    if (isEdge) {
      return {
        isAndroid: true,
        isAndroidChrome: false,
        browserLabel: 'Microsoft Edge (Android)',
      };
    }
    if (isChrome) {
      return {
        isAndroid: true,
        isAndroidChrome: true,
        browserLabel: 'Chrome (Android)',
      };
    }
    return {
      isAndroid: true,
      isAndroidChrome: false,
      browserLabel: 'Android Browser',
    };
  }

  if (isIOS) {
    return {
      isAndroid: false,
      isAndroidChrome: false,
      browserLabel: 'iOS Safari / WebKit (WebXR unsupported by iOS)',
    };
  }

  return {
    isAndroid: false,
    isAndroidChrome: false,
    browserLabel: 'Desktop Browser',
  };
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
  const { isAndroid, isAndroidChrome, browserLabel } =
    detectBrowserEnvironment(userAgent);
  const hasWebGL2 = detectWebGL2();
  const hasNavigatorXR = 'xr' in navigator && Boolean(navigator.xr);
  const hitTestApiAvailable = hasHitTestPrototypeMethod();
  const anchorsApiAvailable = hasAnchorsPrototypeMethod();

  let immersiveAr: SupportStatus = 'unsupported';
  let immersiveArDetail =
    'WebXR immersive-ar is unavailable in this browser.';
  let hitTestStatus: HitTestSupportStatus = 'unsupported';
  let anchorsStatus: AnchorSupportStatus = 'unsupported';

  if (!isSecureContext) {
    immersiveAr = 'insecure-context';
    immersiveArDetail =
      'WebXR requires HTTPS. Open the deployed Vercel HTTPS URL.';
    hitTestStatus = 'insecure-context';
    anchorsStatus = 'insecure-context';
  } else if (hasNavigatorXR && navigator.xr) {
    try {
      const supported = await navigator.xr.isSessionSupported('immersive-ar');
      immersiveAr = supported ? 'supported' : 'unsupported';
      if (supported) {
        immersiveArDetail =
          'WebXR immersive-ar is supported by this browser and device.';
        hitTestStatus = hitTestApiAvailable
          ? 'api-available-unverified'
          : 'unsupported';
        anchorsStatus = anchorsApiAvailable
          ? 'api-available-unverified'
          : 'unsupported';
      } else {
        immersiveArDetail = isAndroid
          ? isAndroidChrome
            ? 'navigator.xr is present, but Chrome reported immersive-ar unsupported. Install/update "Google Play Services for AR" (ARCore) from Play Store — or this phone model is not ARCore-certified.'
            : `Detected ${browserLabel}. Open this link directly in Google Chrome on an ARCore-supported Android phone for WebXR AR.`
          : 'navigator.xr is present, but this desktop/non-ARCore browser does not support immersive-ar camera sessions.';
        hitTestStatus = 'unsupported';
        anchorsStatus = 'unsupported';
      }
    } catch (error) {
      const errMsg =
        error instanceof Error ? `${error.name}: ${error.message}` : String(error);
      immersiveAr = 'unsupported';
      immersiveArDetail = `isSessionSupported("immersive-ar") threw ${errMsg}.`;
      hitTestStatus = 'unsupported';
      anchorsStatus = 'unsupported';
    }
  } else {
    immersiveArDetail = isAndroid
      ? `navigator.xr is missing in ${browserLabel}. Open this HTTPS URL in Google Chrome on Android.`
      : 'navigator.xr is not exposed by this browser (iOS Safari / Firefox / WebKit do not support WebXR immersive-ar).';
  }

  const cameraResult = await queryCameraPermission(isSecureContext);

  return {
    isSecureContext,
    origin,
    hasWebGL2,
    hasNavigatorXR,
    immersiveAr,
    immersiveArDetail,
    hitTestApiAvailable,
    hitTestStatus,
    anchorsApiAvailable,
    anchorsStatus,
    domOverlayStatus: 'unknown',
    environmentBlendMode: 'unknown',
    cameraPermission: cameraResult.state,
    cameraDetail: cameraResult.detail,
    isMobileDevice,
    isAndroid,
    isAndroidChrome,
    browserLabel,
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
