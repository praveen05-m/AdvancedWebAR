import { describe, expect, it, vi } from 'vitest';
import type * as THREE from 'three';
import {
  XR_DIAGNOSTIC_STEP_DEFS,
  createInitialXRDiagnosticSteps,
  formatXRDiagnosticReport,
  updateXRDiagnosticStep,
} from '../src/core/xrDiagnostics';
import { startWorldXRSession } from '../src/core/xrSession';

describe('17-Step WebXR Runtime Diagnostics', () => {
  it('defines all 17 ordered steps and formats copyable failure traces cleanly', () => {
    expect(XR_DIAGNOSTIC_STEP_DEFS).toHaveLength(17);
    let steps = createInitialXRDiagnosticSteps();
    steps = updateXRDiagnosticStep(steps, 1, 'pass', 'Clicked Start WebXR (world-ar)');
    steps = updateXRDiagnosticStep(
      steps,
      5,
      'fail',
      'NotSupportedError: ARCore not installed',
      'NotSupportedError: ARCore not installed',
    );

    expect(steps[0].status).toBe('pass');
    expect(steps[4].status).toBe('fail');
    expect(steps[4].error).toContain('NotSupportedError');

    const report = formatXRDiagnosticReport(steps, {
      origin: 'https://advanced-web-ar-web.vercel.app',
      browserLabel: 'Chrome (Android)',
      userAgent: 'Android Chrome',
      mode: 'world-ar',
      sessionState: 'error',
    });
    expect(report).toContain('1. [PASS   ] Button click received');
    expect(report).toContain('5. [FAIL   ] requestSession() succeeded/failed');
    expect(report).toContain('NotSupportedError: ARCore not installed');
    expect(report).toContain('17. [PENDING] 3D object rendered');
  });

  it('reports exact failure at Step 5 when requestSession rejects instead of hiding errors', async () => {
    Object.defineProperty(window, 'isSecureContext', {
      configurable: true,
      value: true,
    });
    Object.defineProperty(navigator, 'xr', {
      configurable: true,
      value: {
        requestSession: vi
          .fn()
          .mockRejectedValue(
            new DOMException('Session rejected by device', 'NotSupportedError'),
          ),
      },
    });

    const reported: Array<{ id: number; status: string; detail: string }> = [];
    const gl = {
      xr: {
        enabled: false,
        setReferenceSpaceType: vi.fn(),
        setSession: vi.fn(),
      },
      getClearAlpha: vi.fn(() => 1),
      setClearAlpha: vi.fn(),
    } as unknown as THREE.WebGLRenderer;

    const handle = await startWorldXRSession({
      purpose: 'world-ar',
      gl,
      overlayRoot: null,
      onSessionStateChange: vi.fn(),
      onHitTestStatusChange: vi.fn(),
      onDiagnosticStep: (id, status, detail) => {
        reported.push({ id, status, detail });
      },
      onSelect: vi.fn(),
      onEnded: vi.fn(),
    });

    expect(handle).toBeNull();
    expect(reported.some((r) => r.id === 2 && r.status === 'pass')).toBe(true);
    expect(reported.some((r) => r.id === 4 && r.status === 'pass')).toBe(true);
    expect(
      reported.some(
        (r) =>
          r.id === 5 &&
          r.status === 'fail' &&
          r.detail.includes('NotSupportedError'),
      ),
    ).toBe(true);
  });
});
