import { afterEach, describe, expect, it, vi } from 'vitest';
import { detectCapabilities } from '../src/core/capabilities';

describe('Browser & WebXR Capability Detection', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('reports insecure-context honestly when window.isSecureContext is false', async () => {
    Object.defineProperty(window, 'isSecureContext', {
      configurable: true,
      value: false,
    });

    const report = await detectCapabilities();
    expect(report.isSecureContext).toBe(false);
    expect(report.immersiveAr).toBe('insecure-context');
    expect(report.hitTestStatus).toBe('insecure-context');
    expect(report.anchorsStatus).toBe('insecure-context');
    expect(report.cameraPermission).toBe('insecure-context');
  });

  it('detects supported immersive-ar honestly when navigator.xr supports it in a secure context', async () => {
    Object.defineProperty(window, 'isSecureContext', {
      configurable: true,
      value: true,
    });
    Object.defineProperty(navigator, 'xr', {
      configurable: true,
      value: {
        isSessionSupported: vi.fn().mockResolvedValue(true),
      },
    });

    const report = await detectCapabilities();
    expect(report.isSecureContext).toBe(true);
    expect(report.hasNavigatorXR).toBe(true);
    expect(report.immersiveAr).toBe('supported');
  });

  it('detects unsupported immersive-ar honestly when navigator.xr returns false', async () => {
    Object.defineProperty(window, 'isSecureContext', {
      configurable: true,
      value: true,
    });
    Object.defineProperty(navigator, 'xr', {
      configurable: true,
      value: {
        isSessionSupported: vi.fn().mockResolvedValue(false),
      },
    });

    const report = await detectCapabilities();
    expect(report.immersiveAr).toBe('unsupported');
    expect(report.hitTestStatus).toBe('unsupported');
    expect(report.anchorsStatus).toBe('unsupported');
  });

  it('provides actionable ARCore and browser diagnostics on Android Chrome when immersive-ar is unsupported', async () => {
    Object.defineProperty(window, 'isSecureContext', {
      configurable: true,
      value: true,
    });
    Object.defineProperty(navigator, 'userAgent', {
      configurable: true,
      value:
        'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
    });
    Object.defineProperty(navigator, 'xr', {
      configurable: true,
      value: {
        isSessionSupported: vi.fn().mockResolvedValue(false),
      },
    });

    const report = await detectCapabilities();
    expect(report.isAndroid).toBe(true);
    expect(report.isAndroidChrome).toBe(true);
    expect(report.browserLabel).toBe('Chrome (Android)');
    expect(report.immersiveArDetail).toContain('Google Play Services for AR');
  });
});
