export type ARMode = 'model-ar' | 'world-ar' | 'object-tracking';

export type ModelPresetId = 'beacon' | 'pavilion' | 'calibration-rig';

/** Built-in procedural preset ID or custom uploaded model ID (`custom-...`). */
export type ModelAssetId = ModelPresetId | (string & {});

export type Vec3Tuple = [number, number, number];

export type QuatTuple = [number, number, number, number];

export interface ModelPreset {
  id: ModelPresetId;
  name: string;
  description: string;
  accentColor: string;
  defaultScale: number;
}

export interface CustomModelAsset {
  id: string;
  name: string;
  fileName: string;
  fileSizeBytes: number;
  format: 'glb' | 'gltf';
  objectUrl: string;
  createdAt: number;
}

export type PlacementSource =
  | 'model-stage-preview'
  | 'webxr-model-ar'
  | 'webxr-anchor'
  | 'webxr-hit-test'
  | 'world-demo-fallback'
  | 'object-attached';

export interface PlacedModelInstance {
  id: string;
  assetId: ModelAssetId;
  customModelUrl?: string;
  label?: string;
  position: Vec3Tuple;
  rotationY: number;
  quaternion?: QuatTuple;
  scale: number;
  source: PlacementSource;
  anchorId?: string;
  attachedTrackId?: string;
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

export type AnchorSupportStatus =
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
  immersiveArDetail: string;
  hitTestApiAvailable: boolean;
  hitTestStatus: HitTestSupportStatus;
  anchorsApiAvailable: boolean;
  anchorsStatus: AnchorSupportStatus;
  domOverlayStatus: 'unknown' | 'confirmed' | 'unsupported';
  environmentBlendMode: 'unknown' | 'opaque' | 'additive' | 'alpha-blend';
  cameraPermission: CameraPermissionState;
  cameraDetail: string;
  isMobileDevice: boolean;
  isAndroid: boolean;
  isAndroidChrome: boolean;
  browserLabel: string;
  userAgent: string;
  checkedAt: string;
}

export type WebXRSessionState =
  | 'idle'
  | 'requesting'
  | 'active-hit-test'
  | 'active-no-hit-test'
  | 'error';

/** Kept as alias for backwards clarity in World AR module. */
export type WorldARSessionState = WebXRSessionState;

export type WebXRSessionPurpose = 'model-ar' | 'world-ar';

export type ModelInteractionMode = 'place' | 'inspect';
