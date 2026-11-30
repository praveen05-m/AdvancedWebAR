import { useRef } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import type * as THREE from 'three';
import type {
  ModelAssetId,
  ModelPresetId,
  QuatTuple,
  Vec3Tuple,
} from '../shared/types';
import { ProceduralModel } from './ProceduralModel';
import { UploadedGltfModel } from './UploadedGltfModel';

const BUILTIN_PRESETS = new Set<string>([
  'beacon',
  'pavilion',
  'calibration-rig',
]);

export interface ModelRendererProps {
  assetId: ModelAssetId;
  customModelUrl?: string;
  position: Vec3Tuple;
  rotationY?: number;
  quaternion?: QuatTuple;
  scale?: number;
  selected?: boolean;
  autoSpin?: boolean;
  onSelect?: (event: ThreeEvent<MouseEvent>) => void;
}

/**
 * Unified 3D model renderer used identically by Model AR, World AR,
 * and Object Tracking attachment layers.
 */
export function ModelRenderer({
  assetId,
  customModelUrl,
  position,
  rotationY = 0,
  quaternion,
  scale = 1,
  selected = false,
  autoSpin = false,
  onSelect,
}: ModelRendererProps) {
  const spinRef = useRef<THREE.Group>(null);

  useFrame((_, delta) => {
    if (autoSpin && spinRef.current) {
      spinRef.current.rotation.y += delta * 0.7;
    }
  });

  if (BUILTIN_PRESETS.has(assetId)) {
    return (
      <ProceduralModel
        presetId={assetId as ModelPresetId}
        position={position}
        rotationY={rotationY}
        quaternion={quaternion}
        scale={scale}
        selected={selected}
        autoSpin={autoSpin}
        onSelect={onSelect}
      />
    );
  }

  const handleClick = (event: ThreeEvent<MouseEvent>) => {
    if (!onSelect) return;
    event.stopPropagation();
    onSelect(event);
  };

  return (
    <group
      position={position}
      quaternion={quaternion}
      scale={scale}
      onClick={handleClick}
    >
      <group rotation={[0, rotationY, 0]}>
        <group ref={spinRef}>
          {customModelUrl ? (
            <UploadedGltfModel url={customModelUrl} />
          ) : (
            <mesh position={[0, 0.15, 0]}>
              <boxGeometry args={[0.25, 0.25, 0.25]} />
              <meshStandardMaterial color="#94a3b8" />
            </mesh>
          )}
        </group>
      </group>

      {selected && (
        <mesh position={[0, 0.006, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.3, 0.34, 36]} />
          <meshBasicMaterial color="#38bdf8" transparent opacity={0.9} />
        </mesh>
      )}
    </group>
  );
}
