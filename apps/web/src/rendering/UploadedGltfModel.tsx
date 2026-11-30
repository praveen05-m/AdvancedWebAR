import { useEffect, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export interface UploadedGltfModelProps {
  url: string;
  targetHeightMeters?: number;
}

function disposeObject3D(root: THREE.Object3D): void {
  root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const mesh = obj as THREE.Mesh;
      mesh.geometry?.dispose();
      const materials = Array.isArray(mesh.material)
        ? mesh.material
        : [mesh.material];
      materials.forEach((mat) => mat?.dispose());
    }
  });
}

/**
 * Loads a user-uploaded .glb/.gltf blob URL via Three.js GLTFLoader,
 * centers X/Z, rests its bounding-box bottom at y = 0, and normalizes scale
 * so arbitrary CAD/3D assets fit cleanly into AR scenes.
 */
export function UploadedGltfModel({
  url,
  targetHeightMeters = 0.45,
}: UploadedGltfModelProps) {
  const [normalizedGroup, setNormalizedGroup] = useState<THREE.Group | null>(
    null,
  );
  const [loadFailed, setLoadFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let loadedRoot: THREE.Object3D | null = null;
    const loader = new GLTFLoader();

    setLoadFailed(false);
    setNormalizedGroup(null);

    loader.load(
      url,
      (gltf) => {
        if (cancelled) {
          disposeObject3D(gltf.scene);
          return;
        }
        loadedRoot = gltf.scene;
        loadedRoot.traverse((node) => {
          if ((node as THREE.Mesh).isMesh) {
            node.castShadow = true;
            node.receiveShadow = true;
          }
        });

        const box = new THREE.Box3().setFromObject(loadedRoot);
        const wrapper = new THREE.Group();

        if (!box.isEmpty()) {
          const size = new THREE.Vector3();
          const center = new THREE.Vector3();
          box.getSize(size);
          box.getCenter(center);

          const maxDim = Math.max(size.x, size.y, size.z, 0.001);
          if (Number.isFinite(maxDim) && maxDim > 0) {
            const scaleFactor = targetHeightMeters / maxDim;
            loadedRoot.scale.setScalar(scaleFactor);
            loadedRoot.position.set(
              -center.x * scaleFactor,
              -box.min.y * scaleFactor,
              -center.z * scaleFactor,
            );
          }
        }
        wrapper.add(loadedRoot);

        setNormalizedGroup(wrapper);
      },
      undefined,
      () => {
        if (!cancelled) {
          setLoadFailed(true);
        }
      },
    );

    return () => {
      cancelled = true;
      if (loadedRoot) {
        disposeObject3D(loadedRoot);
      }
    };
  }, [url, targetHeightMeters]);

  if (loadFailed) {
    return (
      <mesh position={[0, 0.15, 0]}>
        <boxGeometry args={[0.24, 0.24, 0.24]} />
        <meshStandardMaterial color="#f87171" wireframe />
      </mesh>
    );
  }

  if (!normalizedGroup) {
    return (
      <mesh position={[0, 0.14, 0]}>
        <octahedronGeometry args={[0.1, 0]} />
        <meshStandardMaterial color="#38bdf8" wireframe />
      </mesh>
    );
  }

  return <primitive object={normalizedGroup} />;
}
