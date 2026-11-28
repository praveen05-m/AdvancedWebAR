import type { QuatTuple, Vec3Tuple } from '../../shared/types';

/**
 * Planned contract for future Object Tracking (Phase 2+).
 * Kept isolated here so tracking backends can feed 6DoF poses directly
 * into the shared R3F rendering layer without modifying rendering internals.
 */
export type ObjectTrackingState = 'idle' | 'searching' | 'tracking' | 'lost';

export interface ObjectTrackingTargetDescriptor {
  targetId: string;
  label: string;
  assetUrl?: string;
}

export interface TrackedObjectPose {
  objectId: string;
  confidence: number;
  position: Vec3Tuple;
  quaternion: QuatTuple;
  state: ObjectTrackingState;
  timestamp: number;
}

export interface ObjectTrackingAdapter {
  readonly id: string;
  initialize(targets: ObjectTrackingTargetDescriptor[]): Promise<void>;
  getLatestPoses(): TrackedObjectPose[];
  dispose(): void;
}
