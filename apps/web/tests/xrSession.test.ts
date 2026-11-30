import { afterEach, describe, expect, it, vi } from 'vitest';
import type * as THREE from 'three';
import { startWorldXRSession } from '../src/core/xrSession';

function createMockRenderer() {
  let clearAlpha = 1;
  return {
    xr: {
      enabled: false,
      setReferenceSpaceType: vi.fn(),
      setSession: vi.fn().mockResolvedValue(undefined),
    },
    getClearAlpha: vi.fn(() => clearAlpha),
    setClearAlpha: vi.fn((a: number) => {
      clearAlpha = a;
    }),
  } as unknown as THREE.WebGLRenderer;
}

describe('WebXR World AR Session & Persistent Anchor Lifecycle', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('starts immersive-ar, confirms hit-test + XRAnchor, creates & deletes anchors, and cleans up on end', async () => {
    Object.defineProperty(window, 'isSecureContext', {
      configurable: true,
      value: true,
    });

    const listeners: Record<string, Array<() => void>> = {};
    const cancelHitTest = vi.fn();
    const deleteAnchorFn = vi.fn();
    const mockAnchor = {
      anchorSpace: {} as XRSpace,
      delete: deleteAnchorFn,
    } as unknown as XRAnchor;

    const mockSession = {
      enabledFeatures: ['local', 'hit-test', 'anchors', 'dom-overlay'],
      domOverlayState: { type: 'screen' },
      requestReferenceSpace: vi.fn().mockResolvedValue({}),
      requestHitTestSource: vi.fn().mockResolvedValue({ cancel: cancelHitTest }),
      addEventListener: vi.fn((ev: string, cb: () => void) => {
        listeners[ev] = listeners[ev] ?? [];
        listeners[ev].push(cb);
      }),
      removeEventListener: vi.fn(),
      end: vi.fn(async () => {
        listeners.end?.forEach((cb) => cb());
      }),
    };

    Object.defineProperty(navigator, 'xr', {
      configurable: true,
      value: {
        isSessionSupported: vi.fn().mockResolvedValue(true),
        requestSession: vi.fn().mockResolvedValue(mockSession),
      },
    });

    const onState = vi.fn();
    const onHitTest = vi.fn();
    const onAnchor = vi.fn();
    const onSelect = vi.fn();
    const onEnded = vi.fn();
    const gl = createMockRenderer();

    const handle = await startWorldXRSession({
      purpose: 'world-ar',
      gl,
      overlayRoot: document.createElement('div'),
      onSessionStateChange: onState,
      onHitTestStatusChange: onHitTest,
      onAnchorStatusChange: onAnchor,
      onSelect,
      onEnded,
    });

    expect(handle).not.toBeNull();
    expect(onHitTest).toHaveBeenCalledWith('confirmed');
    expect(onAnchor).toHaveBeenCalledWith('confirmed');
    expect(onState).toHaveBeenCalledWith(
      'active-hit-test',
      expect.stringContaining('persistent anchors'),
    );

    // Create a genuine persistent anchor via hitResult.createAnchor()
    const hitResult = {
      createAnchor: vi.fn().mockResolvedValue(mockAnchor),
    } as unknown as XRHitTestResult;

    const created = await handle!.createPersistentAnchor('a-1', hitResult);
    expect(created).toBe(mockAnchor);
    expect(handle!.anchors.size).toBe(1);

    // Ending session cancels hit-test source, deletes anchors, and restores clearAlpha
    await handle!.end();
    expect(deleteAnchorFn).toHaveBeenCalledTimes(1);
    expect(cancelHitTest).toHaveBeenCalledTimes(1);
    expect(onEnded).toHaveBeenCalledTimes(1);
  });

  it('honestly reports active-no-hit-test when session lacks hit-test support', async () => {
    Object.defineProperty(window, 'isSecureContext', {
      configurable: true,
      value: true,
    });

    const mockSession = {
      enabledFeatures: ['local'],
      requestReferenceSpace: vi.fn().mockResolvedValue({}),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      end: vi.fn().mockResolvedValue(undefined),
    };

    Object.defineProperty(navigator, 'xr', {
      configurable: true,
      value: {
        isSessionSupported: vi.fn().mockResolvedValue(true),
        requestSession: vi.fn().mockResolvedValue(mockSession),
      },
    });

    const onState = vi.fn();
    const onHitTest = vi.fn();
    const handle = await startWorldXRSession({
      purpose: 'world-ar',
      gl: createMockRenderer(),
      overlayRoot: null,
      onSessionStateChange: onState,
      onHitTestStatusChange: onHitTest,
      onSelect: vi.fn(),
      onEnded: vi.fn(),
    });

    expect(handle).not.toBeNull();
    expect(handle!.hitTestSource).toBeNull();
    expect(onHitTest).toHaveBeenCalledWith('unsupported');
    expect(onState).toHaveBeenCalledWith(
      'active-no-hit-test',
      expect.stringContaining('hit-test is not supported'),
    );
  });

  it('prevents beforexrselect on interactive HUD controls and falls back to xrFrame.createAnchor when hitResult.createAnchor is absent', async () => {
    Object.defineProperty(window, 'isSecureContext', {
      configurable: true,
      value: true,
    });

    const mockAnchor = {
      anchorSpace: {} as XRSpace,
      delete: vi.fn(),
    } as unknown as XRAnchor;

    const mockSession = {
      enabledFeatures: ['local', 'hit-test', 'anchors', 'dom-overlay'],
      domOverlayState: { type: 'screen' },
      requestReferenceSpace: vi.fn().mockResolvedValue({}),
      requestHitTestSource: vi.fn().mockResolvedValue({ cancel: vi.fn() }),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      end: vi.fn().mockResolvedValue(undefined),
    };

    Object.defineProperty(navigator, 'xr', {
      configurable: true,
      value: {
        isSessionSupported: vi.fn().mockResolvedValue(true),
        requestSession: vi.fn().mockResolvedValue(mockSession),
      },
    });

    const overlayRoot = document.createElement('div');
    const controlDock = document.createElement('section');
    controlDock.className = 'control-dock';
    const btn = document.createElement('button');
    controlDock.appendChild(btn);
    overlayRoot.appendChild(controlDock);

    const handle = await startWorldXRSession({
      purpose: 'world-ar',
      gl: createMockRenderer(),
      overlayRoot,
      onSessionStateChange: vi.fn(),
      onHitTestStatusChange: vi.fn(),
      onAnchorStatusChange: vi.fn(),
      onSelect: vi.fn(),
      onEnded: vi.fn(),
    });

    // Tapping a button inside .control-dock must prevent WebXR select propagation
    const hudEvent = new Event('beforexrselect', {
      bubbles: true,
      cancelable: true,
    });
    btn.dispatchEvent(hudEvent);
    expect(hudEvent.defaultPrevented).toBe(true);

    // Tapping empty overlay background must NOT prevent WebXR select
    const canvasTapEvent = new Event('beforexrselect', {
      bubbles: true,
      cancelable: true,
    });
    overlayRoot.dispatchEvent(canvasTapEvent);
    expect(canvasTapEvent.defaultPrevented).toBe(false);

    // Fallback to xrFrame.createAnchor when hitResult lacks createAnchor
    const mockFrame = {
      createAnchor: vi.fn().mockResolvedValue(mockAnchor),
    } as unknown as XRFrame;
    const created = await handle!.createPersistentAnchor(
      'frame-anchor-1',
      {} as XRHitTestResult,
      mockFrame,
      {} as XRReferenceSpace,
      {} as XRRigidTransform,
    );
    expect(created).toBe(mockAnchor);
    expect(handle!.anchors.has('frame-anchor-1')).toBe(true);
  });

  it('calls requestSession immediately without requiredFeatures, probes reference spaces before setSession, and falls back to xrFrame.createAnchor on hitResult rejection', async () => {
    Object.defineProperty(window, 'isSecureContext', {
      configurable: true,
      value: true,
    });

    const listeners: Record<string, Array<() => void>> = {};
    const mockSession = {
      enabledFeatures: ['local-floor', 'hit-test', 'anchors'],
      environmentBlendMode: 'alpha-blend',
      requestReferenceSpace: vi.fn(async (spaceType: string) => {
        if (spaceType === 'local') {
          throw new DOMException('local unsupported', 'NotSupportedError');
        }
        return {};
      }),
      requestHitTestSource: vi.fn().mockResolvedValue({ cancel: vi.fn() }),
      addEventListener: vi.fn((ev: string, cb: () => void) => {
        listeners[ev] = listeners[ev] ?? [];
        listeners[ev].push(cb);
      }),
      removeEventListener: vi.fn(),
      end: vi.fn(async () => {
        listeners.end?.forEach((cb) => cb());
      }),
    };

    const isSessionSupported = vi.fn().mockResolvedValue(true);
    const requestSession = vi.fn().mockResolvedValue(mockSession);
    Object.defineProperty(navigator, 'xr', {
      configurable: true,
      value: { isSessionSupported, requestSession },
    });

    const gl = createMockRenderer();
    const fakeBg = { isColor: true } as unknown as THREE.Color;
    const mockScene = { background: fakeBg } as unknown as THREE.Scene;
    const onBlendMode = vi.fn();
    const onAnchorStatus = vi.fn();

    const handle = await startWorldXRSession({
      purpose: 'world-ar',
      gl,
      scene: mockScene,
      overlayRoot: null,
      onSessionStateChange: vi.fn(),
      onHitTestStatusChange: vi.fn(),
      onAnchorStatusChange: onAnchorStatus,
      onBlendModeChange: onBlendMode,
      onSelect: vi.fn(),
      onEnded: vi.fn(),
    });

    // Must NOT await isSessionSupported before requestSession (preserves user activation)
    expect(isSessionSupported).not.toHaveBeenCalled();
    expect(requestSession).toHaveBeenCalledTimes(1);
    const sessionInitArg = requestSession.mock.calls[0][1] as XRSessionInit;
    expect(sessionInitArg.requiredFeatures).toBeUndefined();
    expect(sessionInitArg.optionalFeatures).toContain('hit-test');

    // Probed 'local' -> fell back to 'local-floor' BEFORE calling gl.xr.setSession ONCE
    expect(gl.xr.setReferenceSpaceType).toHaveBeenCalledTimes(1);
    expect(gl.xr.setReferenceSpaceType).toHaveBeenCalledWith('local-floor');
    expect(gl.xr.setSession).toHaveBeenCalledTimes(1);
    expect(mockScene.background).toBeNull();
    expect(onBlendMode).toHaveBeenCalledWith('alpha-blend');
    expect(handle).not.toBeNull();

    // When hitResult.createAnchor() rejects on a feature-point hit, fall back to xrFrame.createAnchor()
    const fallbackAnchor = {
      anchorSpace: {} as XRSpace,
      delete: vi.fn(),
    } as unknown as XRAnchor;
    const failingHitResult = {
      createAnchor: vi
        .fn()
        .mockRejectedValue(new DOMException('feature point', 'UnknownError')),
    } as unknown as XRHitTestResult;
    const mockFrame = {
      createAnchor: vi.fn().mockResolvedValue(fallbackAnchor),
    } as unknown as XRFrame;

    const created = await handle!.createPersistentAnchor(
      'world-a-2',
      failingHitResult,
      mockFrame,
      {} as XRReferenceSpace,
      {} as XRRigidTransform,
    );
    expect(created).toBe(fallbackAnchor);
    expect(handle!.anchors.has('world-a-2')).toBe(true);
    expect(onAnchorStatus).toHaveBeenLastCalledWith('confirmed');

    // Ending session restores scene.background
    await handle!.end();
    expect(mockScene.background).toBe(fakeBg);
  });
});
