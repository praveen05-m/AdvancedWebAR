import type {
  ObjectTrackingAdapter,
  ObjectTrackingTargetDescriptor,
  TrackedObjectPose,
} from '../types';

interface WebARRocksGlobalRuntime {
  init?: (config: Record<string, unknown>) => void;
  destroy?: () => void;
}

declare global {
  interface Window {
    WEBARROCKSOBJECT?: WebARRocksGlobalRuntime;
  }
}

/**
 * Isolated optional adapter for WebAR.rocks.object 6DoF neural object tracking.
 *
 * Architectural Policy:
 * - Zero source code, neural weights, or checkpoints are copied into AdvancedWebAR.
 * - Activates ONLY when the user explicitly supplies an external WebAR.rocks runtime
 *   and a trained neural network `.json` target model URL.
 * - When unconfigured, honestly reports `not-configured` and never fakes 6DoF poses.
 */
export class WebARRocksObjectAdapter implements ObjectTrackingAdapter {
  readonly id = 'webar-rocks-object';
  status: 'not-configured' | 'ready' | 'running' | 'error' = 'not-configured';
  statusMessage =
    'Isolated 6DoF adapter ready. Provide a trained WebAR.rocks .json target model URL and runtime script to enable true neural 6DoF tracking.';

  private latestPoses: TrackedObjectPose[] = [];

  async initialize(targets: ObjectTrackingTargetDescriptor[]): Promise<void> {
    const validTarget = targets.find((t) => Boolean(t.modelJsonUrl));
    if (!validTarget || !validTarget.modelJsonUrl) {
      this.status = 'not-configured';
      this.statusMessage =
        'No trained WebAR.rocks .json target model URL registered yet.';
      return;
    }

    if (typeof window === 'undefined' || !window.WEBARROCKSOBJECT?.init) {
      this.status = 'not-configured';
      this.statusMessage = `Target "${validTarget.label}" registered, but external WEBARROCKSOBJECT runtime script is not loaded in this page.`;
      return;
    }

    this.status = 'ready';
    this.statusMessage = `WebAR.rocks runtime detected for target "${validTarget.label}".`;
  }

  /**
   * Entrypoint for pushing verified 6DoF callbacks from an external WEBARROCKSOBJECT
   * session into the decoupled tracker & R3F renderer.
   */
  ingestExternalPose(pose: TrackedObjectPose): void {
    this.status = 'running';
    const idx = this.latestPoses.findIndex((p) => p.objectId === pose.objectId);
    if (idx >= 0) {
      this.latestPoses[idx] = pose;
    } else {
      this.latestPoses.push(pose);
    }
  }

  getLatestPoses(): TrackedObjectPose[] {
    return [...this.latestPoses];
  }

  dispose(): void {
    this.latestPoses = [];
    this.status = 'not-configured';
    try {
      if (typeof window !== 'undefined') {
        window.WEBARROCKSOBJECT?.destroy?.();
      }
    } catch {
      // Ignore external runtime cleanup errors.
    }
  }
}
