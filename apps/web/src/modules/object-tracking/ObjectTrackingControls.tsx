import { MODEL_PRESETS } from '../../shared/models';
import type {
  CapabilityReport,
  CustomModelAsset,
  ModelAssetId,
} from '../../shared/types';
import { FEATURED_COCO_CLASSES } from './detectors/cocoSsdDetector';
import type { ObjectTrackingTelemetry } from './types';

export interface ObjectTrackingControlsProps {
  capabilities: CapabilityReport;
  telemetry: ObjectTrackingTelemetry;
  webarRocksStatus: string;
  activeAttachAssetId: ModelAssetId;
  customModels: CustomModelAsset[];
  onSelectAttachAsset: (assetId: ModelAssetId) => void;
  onStartDetection: () => void;
  onStopDetection: () => void;
  onOpenCustomAssets: () => void;
}

export function ObjectTrackingControls({
  capabilities,
  telemetry,
  webarRocksStatus,
  activeAttachAssetId,
  customModels,
  onSelectAttachAsset,
  onStartDetection,
  onStopDetection,
  onOpenCustomAssets,
}: ObjectTrackingControlsProps) {
  const canUseCamera =
    capabilities.isSecureContext &&
    capabilities.cameraPermission !== 'unsupported';

  return (
    <section className="control-dock" aria-label="Object Tracking Controls">
      <div className="dock-header">
        <div>
          {telemetry.isRunning ? (
            <span className="badge badge-success">
              LIVE CAMERA — COCO-SSD 2D NN DETECTION (NOT 6DOF)
            </span>
          ) : (
            <span className="badge badge-info">
              OBJECT TRACKING + INFO OVERLAY
            </span>
          )}
          <p className="dock-hint">
            {telemetry.isLoadingModel
              ? 'Loading validated MobileNetV2-SSD (COCO-SSD) neural network in browser...'
              : telemetry.isRunning
                ? `Backend: ${telemetry.runtimeBackend} · ${telemetry.inferenceMs} ms/frame · ${telemetry.fps} FPS · Tap any bounding box to inspect specs or attach a 3D model.`
                : 'Runs real browser-side COCO-SSD neural detection on your live camera feed with IoU/EMA tracking. Unsupported custom objects are never faked.'}
          </p>
        </div>
        <span className="count-pill">{telemetry.activeTracks} tracked</span>
      </div>

      {telemetry.errorMessage && (
        <div className="alert-banner" role="alert">
          {telemetry.errorMessage}
        </div>
      )}

      {/* Supported COCO classes disclosure */}
      <div className="supported-strip">
        <span className="strip-label">Supported pretrained objects:</span>
        <span className="strip-values">
          {FEATURED_COCO_CLASSES.slice(0, 10).join(', ')} (+70 COCO classes)
        </span>
      </div>

      {/* Model selector for attaching to tracked objects */}
      <div className="pill-row" role="group" aria-label="Attachable 3D Model">
        {MODEL_PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            className={`pill-btn ${activeAttachAssetId === preset.id ? 'active' : ''}`}
            onClick={() => onSelectAttachAsset(preset.id)}
          >
            <span
              className="color-dot"
              style={{ backgroundColor: preset.accentColor }}
            />
            {preset.name}
          </button>
        ))}
        {customModels.map((model) => (
          <button
            key={model.id}
            type="button"
            className={`pill-btn ${activeAttachAssetId === model.id ? 'active' : ''}`}
            onClick={() => onSelectAttachAsset(model.id)}
          >
            <span className="color-dot" style={{ backgroundColor: '#f472b6' }} />
            {model.name} (.{model.format})
          </button>
        ))}
      </div>

      <div className="action-row">
        {telemetry.isRunning || telemetry.isLoadingModel ? (
          <button
            type="button"
            className="btn-danger-sm"
            onClick={onStopDetection}
          >
            Stop Camera Detection
          </button>
        ) : (
          <button
            type="button"
            className="btn-primary"
            disabled={!canUseCamera}
            onClick={onStartDetection}
          >
            {canUseCamera
              ? 'Start Live Camera Detection (COCO-SSD)'
              : 'Camera Unavailable (Requires HTTPS)'}
          </button>
        )}

        <button
          type="button"
          className="btn-ghost"
          onClick={onOpenCustomAssets}
        >
          Custom Objects / .GLB
        </button>
      </div>

      <p className="adapter-note">
        <strong>Isolated 6DoF Adapter (WebAR.rocks):</strong> {webarRocksStatus}
      </p>
    </section>
  );
}
