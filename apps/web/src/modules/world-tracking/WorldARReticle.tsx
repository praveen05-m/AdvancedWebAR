import { useRef, type MutableRefObject } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { QuatTuple, Vec3Tuple } from '../../shared/types';

export interface HitPoseSnapshot {
  position: Vec3Tuple;
  quaternion: QuatTuple;
  hitResult: XRHitTestResult;
  poseTransform?: XRRigidTransform;
}

export type FramePlacementCallback = (
  pose: HitPoseSnapshot,
  xrFrame: XRFrame,
  referenceSpace: XRReferenceSpace,
) => void;

export interface PendingPlacementRequest {
  requestedAt: number;
  callback: FramePlacementCallback;
}

export interface WorldARReticleProps {
  hitTestSource: XRHitTestSource | null;
  latestHitPoseRef: MutableRefObject<HitPoseSnapshot | null>;
  pendingPlacementRef?: MutableRefObject<PendingPlacementRequest | null>;
  onHitDetectedChange?: (detected: boolean) => void;
}

const PENDING_PLACEMENT_TTL_MS = 280;

const tempMatrix = new THREE.Matrix4();
const tempPosition = new THREE.Vector3();
const tempQuaternion = new THREE.Quaternion();
const tempScale = new THREE.Vector3();

/**
 * Real WebXR hit-test reticle.
 * Only becomes visible when xrFrame.getHitTestResults returns a live surface hit.
 * Captures the live XRHitTestResult so callers can create persistent XRAnchors.
 */
export function WorldARReticle({
  hitTestSource,
  latestHitPoseRef,
  pendingPlacementRef,
  onHitDetectedChange,
}: WorldARReticleProps) {
  const reticleRef = useRef<THREE.Group>(null);
  const lastDetectedRef = useRef(false);
  const { gl } = useThree();

  useFrame((_, __, xrFrame) => {
    const reticle = reticleRef.current;
    if (!reticle) {
      return;
    }

    if (!hitTestSource || !xrFrame) {
      reticle.visible = false;
      latestHitPoseRef.current = null;
      if (lastDetectedRef.current) {
        lastDetectedRef.current = false;
        onHitDetectedChange?.(false);
      }
      return;
    }

    const referenceSpace = gl.xr.getReferenceSpace();
    if (!referenceSpace) {
      reticle.visible = false;
      latestHitPoseRef.current = null;
      return;
    }

    // Expire stale queued placement taps so phantom objects never spawn later.
    if (
      pendingPlacementRef?.current &&
      Date.now() - pendingPlacementRef.current.requestedAt >
        PENDING_PLACEMENT_TTL_MS
    ) {
      pendingPlacementRef.current = null;
    }

    let hitTestResults: XRHitTestResult[] = [];
    try {
      hitTestResults = xrFrame.getHitTestResults(hitTestSource);
    } catch {
      reticle.visible = false;
      latestHitPoseRef.current = null;
      return;
    }

    if (hitTestResults.length > 0) {
      const hitResult = hitTestResults[0];
      let hitPose: XRPose | null | undefined = null;
      try {
        hitPose = hitResult.getPose(referenceSpace);
      } catch {
        hitPose = null;
      }

      if (hitPose) {
        tempMatrix.fromArray(hitPose.transform.matrix);
        tempMatrix.decompose(tempPosition, tempQuaternion, tempScale);

        reticle.visible = true;
        reticle.position.copy(tempPosition);
        reticle.quaternion.copy(tempQuaternion);

        const snapshot: HitPoseSnapshot = {
          position: [tempPosition.x, tempPosition.y, tempPosition.z],
          quaternion: [
            tempQuaternion.x,
            tempQuaternion.y,
            tempQuaternion.z,
            tempQuaternion.w,
          ],
          hitResult,
          poseTransform: hitPose.transform,
        };
        latestHitPoseRef.current = snapshot;

        // Execute queued placement synchronously inside the active XRFrame
        // so hitResult.createAnchor() / xrFrame.createAnchor() succeeds on ARCore.
        if (pendingPlacementRef?.current) {
          const pending = pendingPlacementRef.current;
          pendingPlacementRef.current = null;
          pending.callback(snapshot, xrFrame, referenceSpace);
        }

        if (!lastDetectedRef.current) {
          lastDetectedRef.current = true;
          onHitDetectedChange?.(true);
        }
        return;
      }
    }

    reticle.visible = false;
    latestHitPoseRef.current = null;
    if (lastDetectedRef.current) {
      lastDetectedRef.current = false;
      onHitDetectedChange?.(false);
    }
  });

  return (
    <group ref={reticleRef} visible={false}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} renderOrder={10}>
        <ringGeometry args={[0.07, 0.105, 32]} />
        <meshBasicMaterial
          color="#34d399"
          transparent
          opacity={0.95}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} renderOrder={10}>
        <circleGeometry args={[0.018, 20]} />
        <meshBasicMaterial
          color="#ffffff"
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}
