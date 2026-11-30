import type { QuatTuple, Vec3Tuple } from '../../shared/types';
import type {
  NormalizedBBox,
  RawObjectDetection,
  TrackedObject,
  TrackedObjectPose,
  TrackerConfig,
} from './types';

export const DEFAULT_TRACKER_CONFIG: TrackerConfig = {
  iouThreshold: 0.3,
  bboxSmoothingAlpha: 0.42,
  poseSmoothingAlpha: 0.35,
  maxMissedFrames: 8,
  minConfidence: 0.48,
};

/**
 * Computes Intersection-over-Union (IoU) for two normalized bounding boxes [x, y, w, h].
 */
export function computeIoU(a: NormalizedBBox, b: NormalizedBBox): number {
  const ax1 = a[0];
  const ay1 = a[1];
  const ax2 = a[0] + Math.max(0, a[2]);
  const ay2 = a[1] + Math.max(0, a[3]);

  const bx1 = b[0];
  const by1 = b[1];
  const bx2 = b[0] + Math.max(0, b[2]);
  const by2 = b[1] + Math.max(0, b[3]);

  const interX1 = Math.max(ax1, bx1);
  const interY1 = Math.max(ay1, by1);
  const interX2 = Math.min(ax2, bx2);
  const interY2 = Math.min(ay2, by2);

  const interW = Math.max(0, interX2 - interX1);
  const interH = Math.max(0, interY2 - interY1);
  const interArea = interW * interH;

  const areaA = Math.max(0, a[2]) * Math.max(0, a[3]);
  const areaB = Math.max(0, b[2]) * Math.max(0, b[3]);
  const unionArea = areaA + areaB - interArea;

  if (unionArea <= 0) {
    return 0;
  }
  return interArea / unionArea;
}

export function smoothBBox(
  prev: NormalizedBBox,
  next: NormalizedBBox,
  alpha: number,
): NormalizedBBox {
  const t = Math.max(0, Math.min(1, alpha));
  return [
    prev[0] + (next[0] - prev[0]) * t,
    prev[1] + (next[1] - prev[1]) * t,
    prev[2] + (next[2] - prev[2]) * t,
    prev[3] + (next[3] - prev[3]) * t,
  ];
}

export function smoothVec3(
  prev: Vec3Tuple,
  next: Vec3Tuple,
  alpha: number,
): Vec3Tuple {
  const t = Math.max(0, Math.min(1, alpha));
  return [
    prev[0] + (next[0] - prev[0]) * t,
    prev[1] + (next[1] - prev[1]) * t,
    prev[2] + (next[2] - prev[2]) * t,
  ];
}

/**
 * Shortest-arc spherical linear interpolation (SLERP) on unit quaternions.
 * Prevents double-cover flipping when smoothing 6DoF orientations.
 */
export function slerpQuaternion(
  prev: QuatTuple,
  next: QuatTuple,
  alpha: number,
): QuatTuple {
  const t = Math.max(0, Math.min(1, alpha));
  let [x0, y0, z0, w0] = prev;
  let [x1, y1, z1, w1] = next;

  let dot = x0 * x1 + y0 * y1 + z0 * z1 + w0 * w1;
  if (dot < 0) {
    dot = -dot;
    x1 = -x1;
    y1 = -y1;
    z1 = -z1;
    w1 = -w1;
  }

  let rx: number;
  let ry: number;
  let rz: number;
  let rw: number;

  if (dot > 0.9995) {
    rx = x0 + t * (x1 - x0);
    ry = y0 + t * (y1 - y0);
    rz = z0 + t * (z1 - z0);
    rw = w0 + t * (w1 - w0);
  } else {
    const theta0 = Math.acos(Math.min(1, Math.max(-1, dot)));
    const theta = theta0 * t;
    const sinTheta = Math.sin(theta);
    const sinTheta0 = Math.sin(theta0);
    const s0 = Math.cos(theta) - (dot * sinTheta) / sinTheta0;
    const s1 = sinTheta / sinTheta0;
    rx = s0 * x0 + s1 * x1;
    ry = s0 * y0 + s1 * y1;
    rz = s0 * z0 + s1 * z1;
    rw = s0 * w0 + s1 * w1;
  }

  const norm = Math.hypot(rx, ry, rz, rw) || 1;
  return [rx / norm, ry / norm, rz / norm, rw / norm];
}

/**
 * Maps a normalized `[x, y, w, h]` video-space bounding box into normalized
 * viewport coordinates when the `<video>` element uses CSS `object-fit: cover`.
 * Eliminates horizontal/vertical box drift on portrait mobile screens.
 */
export function mapVideoBBoxToCoverViewport(
  bbox: NormalizedBBox,
  videoWidth: number,
  videoHeight: number,
  viewportWidth: number,
  viewportHeight: number,
): NormalizedBBox {
  if (
    videoWidth <= 0 ||
    videoHeight <= 0 ||
    viewportWidth <= 0 ||
    viewportHeight <= 0
  ) {
    return bbox;
  }

  const scale = Math.max(
    viewportWidth / videoWidth,
    viewportHeight / videoHeight,
  );
  const renderedWidth = videoWidth * scale;
  const renderedHeight = videoHeight * scale;
  const offsetX = (viewportWidth - renderedWidth) * 0.5;
  const offsetY = (viewportHeight - renderedHeight) * 0.5;

  const px = bbox[0] * renderedWidth + offsetX;
  const py = bbox[1] * renderedHeight + offsetY;
  const pw = bbox[2] * renderedWidth;
  const ph = bbox[3] * renderedHeight;

  const x1 = Math.max(0, Math.min(viewportWidth, px));
  const y1 = Math.max(0, Math.min(viewportHeight, py));
  const x2 = Math.max(0, Math.min(viewportWidth, px + pw));
  const y2 = Math.max(0, Math.min(viewportHeight, py + ph));

  return [
    x1 / viewportWidth,
    y1 / viewportHeight,
    Math.max(0, x2 - x1) / viewportWidth,
    Math.max(0, y2 - y1) / viewportHeight,
  ];
}

/**
 * Projects a normalized 2D bounding box onto an estimated camera-space plane
 * solely for rendering attached 3D overlay models. Clearly marked as
 * `2d-bbox-projected` (NOT true 6DoF).
 */
export function projectBBoxToCameraPlane(bbox: NormalizedBBox): Vec3Tuple {
  const cx = bbox[0] + bbox[2] * 0.5;
  const cy = bbox[1] + bbox[3] * 0.5;
  const ndcX = (cx - 0.5) * 2;
  const ndcY = (0.5 - cy) * 2;
  const approxScale = Math.max(0.12, Math.min(0.85, Math.max(bbox[2], bbox[3])));
  const depth = Number((1.15 / approxScale).toFixed(3));
  const clampedDepth = Math.max(1.2, Math.min(4.2, depth));
  const x = Number((ndcX * clampedDepth * 0.55).toFixed(3));
  const y = Number((ndcY * clampedDepth * 0.42).toFixed(3));
  return [x, y, -clampedDepth];
}

export class MultiObjectTracker {
  private readonly config: TrackerConfig;
  private tracks = new Map<string, TrackedObject>();
  private nextTrackNumber = 1;

  constructor(config: Partial<TrackerConfig> = {}) {
    this.config = { ...DEFAULT_TRACKER_CONFIG, ...config };
  }

  reset(): void {
    this.tracks.clear();
    this.nextTrackNumber = 1;
  }

  update2DDetections(
    rawDetections: RawObjectDetection[],
    nowMs = Date.now(),
  ): TrackedObject[] {
    const detections = rawDetections.filter(
      (d) => d.confidence >= this.config.minConfidence,
    );

    const unmatchedTracks = new Set(this.tracks.keys());
    const unmatchedDetections = new Set(detections.map((_, idx) => idx));

    // Greedy IoU matching restricted to identical class names
    interface MatchCandidate {
      trackId: string;
      detIndex: number;
      iou: number;
    }

    const candidates: MatchCandidate[] = [];
    for (const [trackId, track] of this.tracks.entries()) {
      if (track.poseMode !== '2d-bbox-projected') continue;
      detections.forEach((det, detIndex) => {
        if (det.className !== track.className) return;
        const iou = computeIoU(track.bbox, det.bbox);
        if (iou >= this.config.iouThreshold) {
          candidates.push({ trackId, detIndex, iou });
        }
      });
    }

    candidates.sort((a, b) => b.iou - a.iou);

    for (const candidate of candidates) {
      if (
        !unmatchedTracks.has(candidate.trackId) ||
        !unmatchedDetections.has(candidate.detIndex)
      ) {
        continue;
      }

      const existing = this.tracks.get(candidate.trackId);
      const det = detections[candidate.detIndex];
      if (!existing) continue;

      const smoothedBox = smoothBBox(
        existing.bbox,
        det.bbox,
        this.config.bboxSmoothingAlpha,
      );
      const smoothedPos = projectBBoxToCameraPlane(smoothedBox);

      this.tracks.set(candidate.trackId, {
        ...existing,
        confidence: det.confidence,
        bbox: smoothedBox,
        position: existing.position
          ? smoothVec3(
              existing.position,
              smoothedPos,
              this.config.poseSmoothingAlpha,
            )
          : smoothedPos,
        state: 'tracking',
        missedFrames: 0,
        lastSeenAt: nowMs,
      });

      unmatchedTracks.delete(candidate.trackId);
      unmatchedDetections.delete(candidate.detIndex);
    }

    // Age unmatched tracks (grace period before removal)
    for (const trackId of unmatchedTracks) {
      const existing = this.tracks.get(trackId);
      if (!existing || existing.poseMode !== '2d-bbox-projected') continue;
      const missedFrames = existing.missedFrames + 1;
      if (missedFrames > this.config.maxMissedFrames) {
        this.tracks.delete(trackId);
      } else {
        this.tracks.set(trackId, {
          ...existing,
          state: 'lost',
          missedFrames,
        });
      }
    }

    // Spawn new tracks for unmatched detections
    for (const detIndex of unmatchedDetections) {
      const det = detections[detIndex];
      const trackId = `trk-${this.nextTrackNumber++}`;
      this.tracks.set(trackId, {
        trackId,
        className: det.className,
        confidence: det.confidence,
        bbox: det.bbox,
        poseMode: '2d-bbox-projected',
        position: projectBBoxToCameraPlane(det.bbox),
        state: 'tracking',
        missedFrames: 0,
        lastSeenAt: nowMs,
      });
    }

    return Array.from(this.tracks.values());
  }

  /**
   * Filters 6DoF poses from an external neural 6DoF adapter (e.g. WebAR.rocks.object)
   * using EMA translation smoothing and geodesic Quaternion SLERP.
   */
  update6DoFPoses(
    poses: TrackedObjectPose[],
    nowMs = Date.now(),
  ): TrackedObject[] {
    const activeIds = new Set<string>();

    for (const pose of poses) {
      const trackId = `6dof-${pose.objectId}`;
      activeIds.add(trackId);
      const existing = this.tracks.get(trackId);

      const position = existing?.position
        ? smoothVec3(
            existing.position,
            pose.position,
            this.config.poseSmoothingAlpha,
          )
        : pose.position;

      const quaternion = existing?.quaternion
        ? slerpQuaternion(
            existing.quaternion,
            pose.quaternion,
            this.config.poseSmoothingAlpha,
          )
        : pose.quaternion;

      this.tracks.set(trackId, {
        trackId,
        className: pose.className,
        confidence: pose.confidence,
        bbox: existing?.bbox ?? [0.35, 0.35, 0.3, 0.3],
        poseMode: '6dof-neural',
        position,
        quaternion,
        state: pose.state,
        missedFrames: pose.state === 'tracking' ? 0 : (existing?.missedFrames ?? 0) + 1,
        lastSeenAt: nowMs,
      });
    }

    for (const [trackId, track] of this.tracks.entries()) {
      if (track.poseMode === '6dof-neural' && !activeIds.has(trackId)) {
        const missed = track.missedFrames + 1;
        if (missed > this.config.maxMissedFrames) {
          this.tracks.delete(trackId);
        } else {
          this.tracks.set(trackId, { ...track, state: 'lost', missedFrames: missed });
        }
      }
    }

    return Array.from(this.tracks.values());
  }
}
