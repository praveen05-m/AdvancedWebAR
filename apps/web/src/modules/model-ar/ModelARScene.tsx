import {
  useLayoutEffect,
  useRef,
  useState,
  type MutableRefObject,
} from 'react';
import { Grid, OrbitControls } from '@react-three/drei';
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { ModelRenderer } from '../../rendering/ModelRenderer';
import { SceneLighting } from '../../rendering/SceneLighting';
import type {
  ModelInteractionMode,
  PlacedModelInstance,
  Vec3Tuple,
} from '../../shared/types';
import {
  WorldARReticle,
  type HitPoseSnapshot,
  type PendingPlacementRequest,
} from '../world-tracking/WorldARReticle';

export interface ModelARSceneProps {
  isWebXRActive: boolean;
  hitTestSource: XRHitTestSource | null;
  anchorsMapRef: MutableRefObject<Map<string, XRAnchor>>;
  latestHitPoseRef: MutableRefObject<HitPoseSnapshot | null>;
  pendingPlacementRef: MutableRefObject<PendingPlacementRequest | null>;
  models: PlacedModelInstance[];
  selectedModelId: string | null;
  interactionMode: ModelInteractionMode;
  autoSpin: boolean;
  onSelectModel: (id: string | null) => void;
  onPlaceAtPoint: (point: Vec3Tuple) => void;
  onHitDetectedChange?: (detected: boolean) => void;
}

const modelAnchorMatrix = new THREE.Matrix4();
const modelAnchorPos = new THREE.Vector3();
const modelAnchorQuat = new THREE.Quaternion();
const modelAnchorScale = new THREE.Vector3();

function ModelXRAnchoredNode({
  item,
  anchorsMapRef,
  selected,
  autoSpin,
  onSelect,
}: {
  item: PlacedModelInstance;
  anchorsMapRef: MutableRefObject<Map<string, XRAnchor>>;
  selected: boolean;
  autoSpin: boolean;
  onSelect: () => void;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const { gl } = useThree();

  useLayoutEffect(() => {
    const group = groupRef.current;
    if (!group) return;
    group.position.set(item.position[0], item.position[1], item.position[2]);
    if (item.quaternion) {
      group.quaternion.set(
        item.quaternion[0],
        item.quaternion[1],
        item.quaternion[2],
        item.quaternion[3],
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useFrame((_, __, xrFrame) => {
    if (!xrFrame || !item.anchorId || !groupRef.current) {
      return;
    }
    const xrAnchor = anchorsMapRef.current.get(item.anchorId);
    const referenceSpace = gl.xr.getReferenceSpace();
    if (!xrAnchor || !referenceSpace) {
      return;
    }
    const trackedAnchors = (
      xrFrame as XRFrame & { trackedAnchors?: Set<XRAnchor> }
    ).trackedAnchors;
    if (trackedAnchors && !trackedAnchors.has(xrAnchor)) {
      return;
    }
    try {
      const pose = xrFrame.getPose(xrAnchor.anchorSpace, referenceSpace);
      if (pose) {
        modelAnchorMatrix.fromArray(pose.transform.matrix);
        modelAnchorMatrix.decompose(
          modelAnchorPos,
          modelAnchorQuat,
          modelAnchorScale,
        );
        groupRef.current.position.copy(modelAnchorPos);
        groupRef.current.quaternion.copy(modelAnchorQuat);
      }
    } catch {
      // Ignore transient anchor tracking errors.
    }
  });

  return (
    <group ref={groupRef}>
      <ModelRenderer
        assetId={item.assetId}
        customModelUrl={item.customModelUrl}
        position={[0, 0, 0]}
        rotationY={item.rotationY}
        scale={item.scale}
        selected={selected}
        autoSpin={autoSpin}
        onSelect={onSelect}
      />
    </group>
  );
}

/**
 * Model AR Scene:
 * - When WebXR immersive-ar is active: renders placed 3D models over the real camera feed
 *   with live hit-test reticle placement and persistent XRAnchor tracking when supported.
 * - When WebXR is inactive/unsupported: renders a clearly labeled Non-AR 3D Preview Stage
 *   with OrbitControls for inspecting, placing, scaling, and rotating 3D models.
 */
export function ModelARScene({
  isWebXRActive,
  hitTestSource,
  anchorsMapRef,
  latestHitPoseRef,
  pendingPlacementRef,
  models,
  selectedModelId,
  interactionMode,
  autoSpin,
  onSelectModel,
  onPlaceAtPoint,
  onHitDetectedChange,
}: ModelARSceneProps) {
  const [hoverPoint, setHoverPoint] = useState<Vec3Tuple | null>(null);

  if (isWebXRActive) {
    return (
      <>
        <SceneLighting enableShadows={false} />
        <WorldARReticle
          hitTestSource={hitTestSource}
          latestHitPoseRef={latestHitPoseRef}
          pendingPlacementRef={pendingPlacementRef}
          onHitDetectedChange={onHitDetectedChange}
        />
        {models.map((item) => (
          <ModelXRAnchoredNode
            key={item.id}
            item={item}
            anchorsMapRef={anchorsMapRef}
            selected={item.id === selectedModelId}
            autoSpin={autoSpin && item.id === selectedModelId}
            onSelect={() => onSelectModel(item.id)}
          />
        ))}
      </>
    );
  }

  const handleStageClick = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation();
    const { x, z } = event.point;
    const clampedX = Math.max(-3.5, Math.min(3.5, x));
    const clampedZ = Math.max(-3.5, Math.min(3.5, z));

    if (interactionMode === 'place') {
      onPlaceAtPoint([
        Number(clampedX.toFixed(3)),
        0,
        Number(clampedZ.toFixed(3)),
      ]);
    } else {
      onSelectModel(null);
    }
  };

  const handleStageMove = (event: ThreeEvent<PointerEvent>) => {
    if (interactionMode !== 'place') {
      if (hoverPoint) setHoverPoint(null);
      return;
    }
    event.stopPropagation();
    const { x, z } = event.point;
    setHoverPoint([
      Math.max(-3.5, Math.min(3.5, x)),
      0.004,
      Math.max(-3.5, Math.min(3.5, z)),
    ]);
  };

  return (
    <>
      <SceneLighting enableShadows />

      <OrbitControls
        makeDefault
        enableDamping
        dampingFactor={0.08}
        minDistance={1.1}
        maxDistance={10}
        maxPolarAngle={Math.PI / 2 - 0.04}
        target={[0, 0.22, 0]}
      />

      {/* Non-AR 3D Preview Stage floor */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, -0.002, 0]}
        receiveShadow
        onClick={handleStageClick}
        onPointerMove={handleStageMove}
        onPointerOut={() => setHoverPoint(null)}
      >
        <planeGeometry args={[8, 8]} />
        <meshStandardMaterial color="#111933" roughness={0.9} metalness={0.05} />
      </mesh>

      <Grid
        position={[0, 0.001, 0]}
        args={[8, 8]}
        cellSize={0.5}
        cellThickness={0.6}
        cellColor="#25345c"
        sectionSize={2}
        sectionThickness={1.1}
        sectionColor="#38bdf8"
        fadeDistance={10}
        fadeStrength={1.4}
      />

      {interactionMode === 'place' && hoverPoint && (
        <mesh position={hoverPoint} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.14, 0.18, 28]} />
          <meshBasicMaterial color="#38bdf8" transparent opacity={0.75} />
        </mesh>
      )}

      {models.map((item) => (
        <ModelRenderer
          key={item.id}
          assetId={item.assetId}
          customModelUrl={item.customModelUrl}
          position={item.position}
          rotationY={item.rotationY}
          scale={item.scale}
          selected={item.id === selectedModelId}
          autoSpin={autoSpin && item.id === selectedModelId}
          onSelect={() => onSelectModel(item.id)}
        />
      ))}
    </>
  );
}
