export type ARMode = 'model-ar' | 'world-ar';

export type ModelPresetId = 'beacon' | 'pavilion' | 'calibration-rig';

export type Vec3Tuple = [number, number, number];

export type QuatTuple = [number, number, number, number];

export interface ModelPreset {
  id: ModelPresetId;
  name: string;
  description: string;
  accentColor: string;
  defaultScale: number;
}

export type PlacementSource =
  | 'model-stage'
  | 'webxr-hit-test'
  | 'world-demo-fallback';

export interface PlacedModelInstance {
  id: string;
  presetId: ModelPresetId;
  position: Vec3Tuple;
  rotationY: number;
  quaternion?: QuatTuple;
  scale: number;
  source: PlacementSource;
  createdAt: number;
}

export type SupportStatus =
  | 'checking'
  | 'supported'
  | 'unsupported'
  | 'insecure-context';

export type HitTestSupportStatus =
  | 'checking'
  | 'api-available-unverified'
  | 'confirmed'
  | 'unsupported'
  | 'insecure-context';

export type CameraPermissionState =
  | 'checking'
  | 'granted'
  | 'denied'
  | 'prompt'
  | 'unsupported'
  | 'insecure-context'
  | 'unknown';

export interface CapabilityReport {
  isSecureContext: boolean;
  origin: string;
  hasWebGL2: boolean;
  hasNavigatorXR: boolean;
  immersiveAr: SupportStatus;
  hitTestApiAvailable: boolean;
  hitTestStatus: HitTestSupportStatus;
  cameraPermission: CameraPermissionState;
  cameraDetail: string;
  isMobileDevice: boolean;
  userAgent: string;
  checkedAt: string;
}

export type WorldARSessionState =
  | 'idle'
  | 'requesting'
  | 'active-hit-test'
  | 'active-no-hit-test'
  | 'error';

export type ModelInteractionMode = 'place' | 'inspect';
