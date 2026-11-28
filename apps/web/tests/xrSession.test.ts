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
});
