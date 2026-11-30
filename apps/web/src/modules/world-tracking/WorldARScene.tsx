import { useRef, useState, type MutableRefObject } from 'react';
import { Grid, OrbitControls } from '@react-three/drei';
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { ModelRenderer } from '../../rendering/ModelRenderer';
import { SceneLighting } from '../../rendering/SceneLighting';
import type { PlacedModelInstance, Vec3Tuple } from '../../shared/types';
import {
  WorldARReticle,
  type FramePlacementCallback,
  type HitPoseSnapshot,
} from './WorldARReticle';

export interface WorldARSceneProps {
  isWebXRActive: boolean;
  hitTestSource: XRHitTestSource | null;
  anchorsMapRef: MutableRefObject<Map<string, XRAnchor>>;
  latestHitPoseRef: MutableRefObject<HitPoseSnapshot | null>;
  pendingPlacementRef: MutableRefObject<FramePlacementCallback | null>;
  xrAnchors: PlacedModelInstance[];
  selectedAnchorId: string | null;
  fallbackModels: PlacedModelInstance[];
  onSelectAnchor: (id: string | null) => void;
  onFallbackPlaceAtPoint: (point: Vec3Tuple) => void;
  onHitDetectedChange: (detected: boolean) => void;
}

const anchorMatrix = new THREE.Matrix4();
const anchorPos = new THREE.Vector3();
const anchorQuat = new THREE.Quaternion();
const anchorScale = new THREE.Vector3();

interface AnchoredModelNodeProps {
  item: PlacedModelInstance;
  anchorsMapRef: MutableRefObject<Map<string, XRAnchor>>;
  selected: boolean;
  onSelect: () => void;
}

/**
 * Renders a WebXR-placed model and updates its group transform directly
 * from XRAnchor.anchorSpace each XRFrame when persistent anchors are active.
 */
function AnchoredModelNode({
  item,
  anchorsMapRef,
  selected,
  onSelect,
}: AnchoredModelNodeProps) {
  const groupRef = useRef<THREE.Group>(null);
  const { gl } = useThree();

  useFrame((_, __, xrFrame) => {
    if (!xrFrame || !item.anchorId || !groupRef.current) {
      return;
    }
    const xrAnchor = anchorsMapRef.current.get(item.anchorId);
    const referenceSpace = gl.xr.getReferenceSpace();
    if (!xrAnchor || !referenceSpace) {
      return;
    }
    const pose = xrFrame.getPose(xrAnchor.anchorSpace, referenceSpace);
    if (pose) {
      anchorMatrix.fromArray(pose.transform.matrix);
      anchorMatrix.decompose(anchorPos, anchorQuat, anchorScale);
      groupRef.current.position.copy(anchorPos);
      groupRef.current.quaternion.copy(anchorQuat);
    }
  });

  return (
    <group
      ref={groupRef}
      position={item.position}
      quaternion={item.quaternion}
    >
      <ModelRenderer
        assetId={item.assetId}
        customModelUrl={item.customModelUrl}
        position={[0, 0, 0]}
        rotationY={item.rotationY}
        scale={item.scale}
        selected={selected}
        onSelect={onSelect}
      />
    </group>
  );
}

/**
 * World AR Scene strictly separates:
 * 1. Real WebXR immersive-ar rendering (transparent camera passthrough + real hit-test reticle + persistent XRAnchors)
 * 2. Clearly labeled Non-WebXR Demo Fallback (virtual grid plane for browsers/devices without WebXR support)
 */
export function WorldARScene({
  isWebXRActive,
  hitTestSource,
  anchorsMapRef,
  latestHitPoseRef,
  pendingPlacementRef,
  xrAnchors,
  selectedAnchorId,
  fallbackModels,
  onSelectAnchor,
  onFallbackPlaceAtPoint,
  onHitDetectedChange,
}: WorldARSceneProps) {
  const [fallbackHover, setFallbackHover] = useState<Vec3Tuple | null>(null);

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
        {xrAnchors.map((anchor) => (
          <AnchoredModelNode
            key={anchor.id}
            item={anchor}
            anchorsMapRef={anchorsMapRef}
            selected={anchor.id === selectedAnchorId}
            onSelect={() => onSelectAnchor(anchor.id)}
          />
        ))}
      </>
    );
  }

  // Non-WebXR Demo Fallback (virtual floor preview — NOT real World AR)
  const handleFallbackClick = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation();
    const { x, z } = event.point;
    onFallbackPlaceAtPoint([
      Number(Math.max(-3.5, Math.min(3.5, x)).toFixed(3)),
      0,
      Number(Math.max(-3.5, Math.min(3.5, z)).toFixed(3)),
    ]);
  };

  const handleFallbackMove = (event: ThreeEvent<PointerEvent>) => {
    event.stopPropagation();
    const { x, z } = event.point;
    setFallbackHover([
      Math.max(-3.5, Math.min(3.5, x)),
      0.005,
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
        minDistance={1.2}
        maxDistance={10}
        maxPolarAngle={Math.PI / 2 - 0.04}
        target={[0, 0.2, 0]}
      />

      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, -0.002, 0]}
        receiveShadow
        onClick={handleFallbackClick}
        onPointerMove={handleFallbackMove}
        onPointerOut={() => setFallbackHover(null)}
      >
        <planeGeometry args={[8, 8]} />
        <meshStandardMaterial color="#181526" roughness={0.92} metalness={0.05} />
      </mesh>

      <Grid
        position={[0, 0.001, 0]}
        args={[8, 8]}
        cellSize={0.5}
        cellThickness={0.6}
        cellColor="#3b2f59"
        sectionSize={2}
        sectionThickness={1.1}
        sectionColor="#f59e0b"
        fadeDistance={10}
        fadeStrength={1.4}
      />

      {fallbackHover && (
        <mesh position={fallbackHover} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.12, 0.16, 28]} />
          <meshBasicMaterial color="#f59e0b" transparent opacity={0.85} />
        </mesh>
      )}

      {fallbackModels.map((item) => (
        <ModelRenderer
          key={item.id}
          assetId={item.assetId}
          customModelUrl={item.customModelUrl}
          position={item.position}
          rotationY={item.rotationY}
          scale={item.scale}
        />
      ))}
    </>
  );
}
