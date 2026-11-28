import { useState } from 'react';
import { Grid, OrbitControls } from '@react-three/drei';
import type { ThreeEvent } from '@react-three/fiber';
import { ProceduralModel } from '../../rendering/ProceduralModel';
import { SceneLighting } from '../../rendering/SceneLighting';
import type {
  ModelInteractionMode,
  PlacedModelInstance,
  Vec3Tuple,
} from '../../shared/types';

export interface ModelARSceneProps {
  models: PlacedModelInstance[];
  selectedModelId: string | null;
  interactionMode: ModelInteractionMode;
  autoSpin: boolean;
  onSelectModel: (id: string | null) => void;
  onPlaceAtPoint: (point: Vec3Tuple) => void;
}

export function ModelARScene({
  models,
  selectedModelId,
  interactionMode,
  autoSpin,
  onSelectModel,
  onPlaceAtPoint,
}: ModelARSceneProps) {
  const [hoverPoint, setHoverPoint] = useState<Vec3Tuple | null>(null);

  const handleStageClick = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation();
    const { x, z } = event.point;
    const clampedX = Math.max(-3.5, Math.min(3.5, x));
    const clampedZ = Math.max(-3.5, Math.min(3.5, z));

    if (interactionMode === 'place') {
      onPlaceAtPoint([Number(clampedX.toFixed(3)), 0, Number(clampedZ.toFixed(3))]);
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

      {/* Interactive Model AR placement floor */}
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

      {/* Placement preview cursor in Place mode */}
      {interactionMode === 'place' && hoverPoint && (
        <mesh position={hoverPoint} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.14, 0.18, 28]} />
          <meshBasicMaterial color="#38bdf8" transparent opacity={0.75} />
        </mesh>
      )}

      {/* Placed 3D models */}
      {models.map((item) => (
        <ProceduralModel
          key={item.id}
          presetId={item.presetId}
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
