import { useState, type MutableRefObject } from 'react';
import { Grid, OrbitControls } from '@react-three/drei';
import type { ThreeEvent } from '@react-three/fiber';
import { ProceduralModel } from '../../rendering/ProceduralModel';
import { SceneLighting } from '../../rendering/SceneLighting';
import type { PlacedModelInstance, Vec3Tuple } from '../../shared/types';
import {
  WorldARReticle,
  type HitPoseSnapshot,
} from './WorldARReticle';

export interface WorldARSceneProps {
  isWebXRActive: boolean;
  hitTestSource: XRHitTestSource | null;
  latestHitPoseRef: MutableRefObject<HitPoseSnapshot | null>;
  xrAnchors: PlacedModelInstance[];
  fallbackModels: PlacedModelInstance[];
  onFallbackPlaceAtPoint: (point: Vec3Tuple) => void;
  onHitDetectedChange: (detected: boolean) => void;
}

/**
 * World AR Scene strictly separates:
 * 1. Real WebXR immersive-ar rendering (transparent camera passthrough + real hit-test reticle + real world anchors)
 * 2. Clearly labeled Non-WebXR Demo Fallback (virtual grid plane for browsers/devices without WebXR support)
 */
export function WorldARScene({
  isWebXRActive,
  hitTestSource,
  latestHitPoseRef,
  xrAnchors,
  fallbackModels,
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
          onHitDetectedChange={onHitDetectedChange}
        />
        {xrAnchors.map((anchor) => (
          <ProceduralModel
            key={anchor.id}
            presetId={anchor.presetId}
            position={anchor.position}
            quaternion={anchor.quaternion}
            scale={anchor.scale}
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
        <ProceduralModel
          key={item.id}
          presetId={item.presetId}
          position={item.position}
          rotationY={item.rotationY}
          scale={item.scale}
        />
      ))}
    </>
  );
}
