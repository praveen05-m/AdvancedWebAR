import { useRef } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import type * as THREE from 'three';
import type { ModelPresetId, QuatTuple, Vec3Tuple } from '../shared/types';

export interface ProceduralModelProps {
  presetId: ModelPresetId;
  position: Vec3Tuple;
  rotationY?: number;
  quaternion?: QuatTuple;
  scale?: number;
  selected?: boolean;
  autoSpin?: boolean;
  onSelect?: (event: ThreeEvent<MouseEvent>) => void;
}

function BeaconMesh() {
  const ringRef = useRef<THREE.Mesh>(null);
  const coreRef = useRef<THREE.Mesh>(null);

  useFrame((_, delta) => {
    if (ringRef.current) {
      ringRef.current.rotation.z += delta * 1.1;
    }
    if (coreRef.current) {
      coreRef.current.rotation.y += delta * 0.8;
    }
  });

  return (
    <group>
      {/* Octagonal base */}
      <mesh position={[0, 0.03, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.2, 0.24, 0.06, 8]} />
        <meshStandardMaterial color="#1e293b" metalness={0.55} roughness={0.35} />
      </mesh>
      {/* Lower collar */}
      <mesh position={[0, 0.075, 0]} castShadow>
        <cylinderGeometry args={[0.12, 0.16, 0.04, 16]} />
        <meshStandardMaterial color="#334155" metalness={0.65} roughness={0.28} />
      </mesh>
      {/* Vertical pylon */}
      <mesh position={[0, 0.22, 0]} castShadow>
        <cylinderGeometry args={[0.045, 0.065, 0.26, 12]} />
        <meshStandardMaterial color="#cbd5e1" metalness={0.7} roughness={0.25} />
      </mesh>
      {/* Glowing emitter core */}
      <mesh ref={coreRef} position={[0, 0.41, 0]} castShadow>
        <octahedronGeometry args={[0.09, 0]} />
        <meshStandardMaterial
          color="#38bdf8"
          emissive="#0284c7"
          emissiveIntensity={0.8}
          metalness={0.2}
          roughness={0.15}
        />
      </mesh>
      {/* Orbiting scanner ring */}
      <mesh
        ref={ringRef}
        position={[0, 0.41, 0]}
        rotation={[Math.PI * 0.38, 0.2, 0]}
        castShadow
      >
        <torusGeometry args={[0.16, 0.014, 12, 32]} />
        <meshStandardMaterial
          color="#7dd3fc"
          emissive="#0369a1"
          emissiveIntensity={0.45}
          metalness={0.8}
          roughness={0.2}
        />
      </mesh>
    </group>
  );
}

function PavilionMesh() {
  const columnPositions: [number, number][] = [
    [-0.17, -0.17],
    [0.17, -0.17],
    [-0.17, 0.17],
    [0.17, 0.17],
  ];

  return (
    <group>
      {/* Base plinth */}
      <mesh position={[0, 0.025, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.48, 0.05, 0.48]} />
        <meshStandardMaterial color="#334155" roughness={0.7} metalness={0.15} />
      </mesh>
      {/* Four structural columns */}
      {columnPositions.map(([x, z], idx) => (
        <mesh key={idx} position={[x, 0.19, z]} castShadow receiveShadow>
          <boxGeometry args={[0.045, 0.28, 0.045]} />
          <meshStandardMaterial color="#e2e8f0" roughness={0.4} metalness={0.25} />
        </mesh>
      ))}
      {/* Central illuminated atrium */}
      <mesh position={[0, 0.175, 0]} castShadow>
        <cylinderGeometry args={[0.085, 0.085, 0.25, 20]} />
        <meshStandardMaterial
          color="#a78bfa"
          emissive="#6d28d9"
          emissiveIntensity={0.65}
          roughness={0.2}
          metalness={0.2}
        />
      </mesh>
      {/* Cantilevered roof deck */}
      <mesh position={[0.02, 0.35, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.56, 0.045, 0.5]} />
        <meshStandardMaterial color="#1e293b" roughness={0.35} metalness={0.5} />
      </mesh>
      {/* Rooftop skylight frame */}
      <mesh position={[0, 0.39, 0]} castShadow>
        <boxGeometry args={[0.24, 0.035, 0.24]} />
        <meshStandardMaterial color="#c4b5fd" roughness={0.25} metalness={0.4} />
      </mesh>
    </group>
  );
}

function CalibrationRigMesh() {
  return (
    <group>
      {/* Reference base plate */}
      <mesh position={[0, 0.02, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.38, 0.04, 0.38]} />
        <meshStandardMaterial color="#0f172a" metalness={0.5} roughness={0.4} />
      </mesh>
      {/* Main measurement block */}
      <mesh position={[0, 0.19, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.26, 0.3, 0.26]} />
        <meshStandardMaterial color="#1e293b" metalness={0.45} roughness={0.35} />
      </mesh>
      {/* Top calibration sphere */}
      <mesh position={[0, 0.4, 0]} castShadow>
        <sphereGeometry args={[0.075, 24, 24]} />
        <meshStandardMaterial
          color="#34d399"
          emissive="#059669"
          emissiveIntensity={0.5}
          metalness={0.4}
          roughness={0.2}
        />
      </mesh>
      {/* +X Axis indicator (Red) */}
      <mesh position={[0.22, 0.19, 0]} rotation={[0, 0, -Math.PI / 2]}>
        <cylinderGeometry args={[0.012, 0.012, 0.18, 10]} />
        <meshStandardMaterial color="#ef4444" emissive="#991b1b" emissiveIntensity={0.4} />
      </mesh>
      {/* +Y Axis indicator (Green) */}
      <mesh position={[0, 0.51, 0]}>
        <cylinderGeometry args={[0.012, 0.012, 0.12, 10]} />
        <meshStandardMaterial color="#22c55e" emissive="#166534" emissiveIntensity={0.4} />
      </mesh>
      {/* +Z Axis indicator (Blue) */}
      <mesh position={[0, 0.19, 0.22]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.012, 0.012, 0.18, 10]} />
        <meshStandardMaterial color="#3b82f6" emissive="#1e40af" emissiveIntensity={0.4} />
      </mesh>
    </group>
  );
}

export function ProceduralModel({
  presetId,
  position,
  rotationY = 0,
  quaternion,
  scale = 1,
  selected = false,
  autoSpin = false,
  onSelect,
}: ProceduralModelProps) {
  const spinGroupRef = useRef<THREE.Group>(null);

  useFrame((_, delta) => {
    if (autoSpin && spinGroupRef.current) {
      spinGroupRef.current.rotation.y += delta * 0.7;
    }
  });

  const handleClick = (event: ThreeEvent<MouseEvent>) => {
    if (!onSelect) {
      return;
    }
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
        <group ref={spinGroupRef}>
          {presetId === 'beacon' && <BeaconMesh />}
          {presetId === 'pavilion' && <PavilionMesh />}
          {presetId === 'calibration-rig' && <CalibrationRigMesh />}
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
