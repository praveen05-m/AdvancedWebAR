import { useEffect } from 'react';
import { Html } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import { ModelRenderer } from '../../rendering/ModelRenderer';
import { SceneLighting } from '../../rendering/SceneLighting';
import type { CustomModelAsset, ModelAssetId } from '../../shared/types';
import type { CustomObjectRegistration } from '../custom-object/registry';
import type { TrackedObject } from '../object-tracking/types';
import { resolveObjectInfo } from './catalog';

export interface InfoOverlay3DLayerProps {
  tracks: TrackedObject[];
  attachedModelsByTrack: Record<string, ModelAssetId>;
  customModels: CustomModelAsset[];
  customRegistrations: CustomObjectRegistration[];
}

/**
 * Aligns the R3F camera to camera-space identity `[0, 0, 0]` looking down `-Z`
 * while Object Tracking is active so 2D-projected and 6DoF overlays match the
 * live `<video>` feed, and restores the default 3D stage camera on unmount.
 */
function ObjectTrackingCameraRig() {
  const { camera } = useThree();

  useEffect(() => {
    camera.position.set(0, 0, 0);
    camera.up.set(0, 1, 0);
    camera.lookAt(0, 0, -1);
    camera.updateProjectionMatrix();

    return () => {
      camera.position.set(2.1, 1.65, 2.45);
      camera.up.set(0, 1, 0);
      camera.lookAt(0, 0.22, 0);
      camera.updateProjectionMatrix();
    };
  }, [camera]);

  return null;
}

/**
 * Shared R3F 3D layer for Object Tracking.
 * Renders attached 3D models & 3D spatial pins directly from TrackedObject poses:
 * - True 6DoF [position, quaternion] when driven by a 6DoF adapter
 * - Camera-plane projected overlay when driven by 2D COCO-SSD detection
 */
export function InfoOverlay3DLayer({
  tracks,
  attachedModelsByTrack,
  customModels,
  customRegistrations,
}: InfoOverlay3DLayerProps) {
  return (
    <>
      <ObjectTrackingCameraRig />
      <SceneLighting enableShadows={false} />
      {tracks.map((track) => {
        const attachedAssetId = attachedModelsByTrack[track.trackId];
        if (!attachedAssetId || !track.position) {
          return null;
        }
        const customAsset = customModels.find((m) => m.id === attachedAssetId);
        const info = resolveObjectInfo(track.className, customRegistrations);

        return (
          <group
            key={track.trackId}
            position={track.position}
            quaternion={track.quaternion}
          >
            <ModelRenderer
              assetId={attachedAssetId}
              customModelUrl={customAsset?.objectUrl}
              position={[0, 0, 0]}
              scale={0.7}
              autoSpin={track.poseMode !== '6dof-neural'}
            />
            <Html position={[0, 0.42, 0]} center distanceFactor={4}>
              <div className="spatial-pin">
                <strong>{info.displayName}</strong>
                <span>
                  {track.poseMode === '6dof-neural'
                    ? '6DoF Locked'
                    : '2D Projected Overlay'}
                </span>
              </div>
            </Html>
          </group>
        );
      })}
    </>
  );
}
