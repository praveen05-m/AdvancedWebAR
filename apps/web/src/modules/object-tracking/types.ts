import type { QuatTuple, Vec3Tuple } from '../../shared/types';

export type ObjectTrackingState = 'idle' | 'searching' | 'tracking' | 'lost';

export type TrackingPoseMode = '2d-bbox-projected' | '6dof-neural';

/** Normalized `[x, y, width, height]` in `[0..1]` video coordinates. */
export type NormalizedBBox = [number, number, number, number];

export interface RawObjectDetection {
  className: string;
  confidence: number;
  bbox: NormalizedBBox;
}

export interface ObjectTrackingTargetDescriptor {
  targetId: string;
  label: string;
  modelJsonUrl?: string;
}

export interface TrackedObjectPose {
  objectId: string;
  className: string;
  confidence: number;
  position: Vec3Tuple;
  quaternion: QuatTuple;
  state: ObjectTrackingState;
  timestamp: number;
}

export interface TrackedObject {
  trackId: string;
  className: string;
  confidence: number;
  bbox: NormalizedBBox;
  poseMode: TrackingPoseMode;
  position?: Vec3Tuple;
  quaternion?: QuatTuple;
  state: ObjectTrackingState;
  missedFrames: number;
  lastSeenAt: number;
}

export interface ObjectDetectorBackend {
  readonly id: string;
  readonly label: string;
  readonly supportedClasses: readonly string[];
  initialize(): Promise<{ runtimeBackend: string }>;
  detect(video: HTMLVideoElement): Promise<RawObjectDetection[]>;
  dispose(): void;
}

export interface ObjectTrackingAdapter {
  readonly id: string;
  readonly status: 'not-configured' | 'ready' | 'running' | 'error';
  readonly statusMessage: string;
  initialize(targets: ObjectTrackingTargetDescriptor[]): Promise<void>;
  getLatestPoses(): TrackedObjectPose[];
  dispose(): void;
}

export interface TrackerConfig {
  iouThreshold: number;
  bboxSmoothingAlpha: number;
  poseSmoothingAlpha: number;
  maxMissedFrames: number;
  minConfidence: number;
}

export interface ObjectTrackingTelemetry {
  isRunning: boolean;
  isLoadingModel: boolean;
  runtimeBackend: string;
  inferenceMs: number;
  fps: number;
  activeTracks: number;
  errorMessage: string | null;
}
