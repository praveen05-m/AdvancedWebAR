import { Html } from '@react-three/drei';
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
