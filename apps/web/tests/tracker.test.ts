import { describe, expect, it } from 'vitest';
import {
  MultiObjectTracker,
  computeIoU,
  mapVideoBBoxToCoverViewport,
  slerpQuaternion,
  smoothBBox,
  smoothVec3,
} from '../src/modules/object-tracking/tracker';

describe('MultiObjectTracker & Math Primitives', () => {
  it('computes accurate Intersection-over-Union (IoU)', () => {
    expect(computeIoU([0, 0, 0.5, 0.5], [0, 0, 0.5, 0.5])).toBeCloseTo(1, 5);
    expect(computeIoU([0, 0, 0.2, 0.2], [0.5, 0.5, 0.2, 0.2])).toBe(0);
    // 0.25x0.5 overlap over (0.5*0.5 + 0.5*0.5 - 0.125) = 0.125 / 0.375 = 1/3
    expect(computeIoU([0, 0, 0.5, 0.5], [0.25, 0, 0.5, 0.5])).toBeCloseTo(
      1 / 3,
      5,
    );
  });

  it('smooths bounding boxes and 3D vectors with EMA', () => {
    const box = smoothBBox([0.1, 0.1, 0.2, 0.2], [0.3, 0.3, 0.4, 0.4], 0.5);
    expect(box[0]).toBeCloseTo(0.2, 5);
    expect(box[3]).toBeCloseTo(0.3, 5);

    const vec = smoothVec3([0, 0, 0], [2, 4, -6], 0.25);
    expect(vec).toEqual([0.5, 1, -1.5]);
  });

  it('handles quaternion double-cover shortest-arc SLERP without flipping', () => {
    // q and -q represent the identical identity rotation; SLERP at t=0.5 must stay unit identity
    const q = slerpQuaternion([0, 0, 0, 1], [0, 0, 0, -1], 0.5);
    const norm = Math.hypot(q[0], q[1], q[2], q[3]);
    expect(norm).toBeCloseTo(1, 5);
    expect(Math.abs(q[3])).toBeCloseTo(1, 5);
  });

  it('maintains persistent track IDs across frames, smooths boxes, and prunes lost tracks', () => {
    const tracker = new MultiObjectTracker({
      iouThreshold: 0.3,
      bboxSmoothingAlpha: 0.5,
      maxMissedFrames: 2,
      minConfidence: 0.5,
    });

    // Frame 1: detect cup + below-threshold noise (ignored)
    const f1 = tracker.update2DDetections(
      [
        { className: 'cup', confidence: 0.9, bbox: [0.2, 0.2, 0.2, 0.2] },
        { className: 'book', confidence: 0.2, bbox: [0.6, 0.6, 0.2, 0.2] },
      ],
      1000,
    );
    expect(f1).toHaveLength(1);
    expect(f1[0].trackId).toBe('trk-1');
    expect(f1[0].poseMode).toBe('2d-bbox-projected');
    expect(f1[0].state).toBe('tracking');

    // Frame 2: slightly shifted cup matches trk-1 and smooths bbox
    const f2 = tracker.update2DDetections(
      [{ className: 'cup', confidence: 0.92, bbox: [0.24, 0.2, 0.2, 0.2] }],
      1050,
    );
    expect(f2).toHaveLength(1);
    expect(f2[0].trackId).toBe('trk-1');
    expect(f2[0].bbox[0]).toBeCloseTo(0.22, 5);

    // Frames 3-4: missing cup enters 'lost' grace period
    const f3 = tracker.update2DDetections([], 1100);
    expect(f3).toHaveLength(1);
    expect(f3[0].state).toBe('lost');
    expect(f3[0].missedFrames).toBe(1);

    const f4 = tracker.update2DDetections([], 1150);
    expect(f4).toHaveLength(1);
    expect(f4[0].missedFrames).toBe(2);

    // Frame 5: exceeds maxMissedFrames -> pruned cleanly
    const f5 = tracker.update2DDetections([], 1200);
    expect(f5).toHaveLength(0);
  });

  it('filters 6DoF poses from neural adapters using EMA + SLERP', () => {
    const tracker = new MultiObjectTracker({ poseSmoothingAlpha: 0.5 });

    const p1 = tracker.update6DoFPoses(
      [
        {
          objectId: 'valve-1',
          className: 'valve',
          confidence: 0.95,
          position: [0, 0, -1],
          quaternion: [0, 0, 0, 1],
          state: 'tracking',
          timestamp: 100,
        },
      ],
      100,
    );
    expect(p1).toHaveLength(1);
    expect(p1[0].poseMode).toBe('6dof-neural');
    expect(p1[0].position).toEqual([0, 0, -1]);

    const p2 = tracker.update6DoFPoses(
      [
        {
          objectId: 'valve-1',
          className: 'valve',
          confidence: 0.96,
          position: [0.4, 0, -1],
          quaternion: [0, 0, 0, 1],
          state: 'tracking',
          timestamp: 133,
        },
      ],
      133,
    );
    expect(p2[0].position?.[0]).toBeCloseTo(0.2, 5);
  });

  it('maps normalized video bounding boxes accurately onto object-fit: cover portrait viewports', () => {
    // 640x480 landscape camera displayed on a 400x800 portrait screen:
    // scale = max(400/640, 800/480) = 5/3 -> rendered = 1066.67 x 800, offsetX = -333.33
    // A centered box [0.4, 0.25, 0.2, 0.5] should stay centered horizontally at x=0.5
    const mapped = mapVideoBBoxToCoverViewport(
      [0.4, 0.25, 0.2, 0.5],
      640,
      480,
      400,
      800,
    );
    const centerX = mapped[0] + mapped[2] / 2;
    expect(centerX).toBeCloseTo(0.5, 4);
    expect(mapped[1]).toBeCloseTo(0.25, 4);
    expect(mapped[3]).toBeCloseTo(0.5, 4);
    expect(mapped[2]).toBeGreaterThan(0.2); // wider in portrait viewport due to horizontal crop
  });
});
