export type {
  NormalizedBBox,
  ObjectDetectorBackend,
  ObjectTrackingAdapter,
  ObjectTrackingState,
  ObjectTrackingTargetDescriptor,
  ObjectTrackingTelemetry,
  RawObjectDetection,
  TrackedObject,
  TrackedObjectPose,
  TrackerConfig,
  TrackingPoseMode,
} from './types';
export {
  DEFAULT_TRACKER_CONFIG,
  MultiObjectTracker,
  computeIoU,
  mapVideoBBoxToCoverViewport,
  projectBBoxToCameraPlane,
  slerpQuaternion,
  smoothBBox,
  smoothVec3,
} from './tracker';
export {
  CocoSsdDetector,
  FEATURED_COCO_CLASSES,
} from './detectors/cocoSsdDetector';
export { WebARRocksObjectAdapter } from './adapters/webarRocksAdapter';
export { ObjectTrackingControls } from './ObjectTrackingControls';
