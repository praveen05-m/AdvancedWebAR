import type { CustomModelAsset, ModelAssetId } from '../../shared/types';
import { validateModelFile } from './validator';

export interface CustomObjectRegistration {
  id: string;
  /** Either a supported COCO class key (e.g. "cup") or a custom WebAR.rocks target key. */
  matchKey: string;
  displayName: string;
  category: string;
  summary: string;
  specs: Record<string, string>;
  attachedModelAssetId?: ModelAssetId;
  webarRocksModelUrl?: string;
  createdAt: number;
}

export interface RegisterModelOutcome {
  ok: boolean;
  asset?: CustomModelAsset;
  error?: string;
}

export function deriveDisplayNameFromFile(fileName: string): string {
  const stripped = fileName.replace(/\.(glb|gltf)$/i, '').replace(/[_-]+/g, ' ').trim();
  if (!stripped) {
    return 'Custom 3D Model';
  }
  return stripped.slice(0, 32);
}

export async function createValidatedCustomModelAsset(
  file: File,
  customName?: string,
): Promise<RegisterModelOutcome> {
  const validation = await validateModelFile(file);
  if (!validation.valid || !validation.format) {
    return { ok: false, error: validation.error ?? 'Model validation failed.' };
  }

  const objectUrl = URL.createObjectURL(file);
  const asset: CustomModelAsset = {
    id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: customName?.trim() || deriveDisplayNameFromFile(file.name),
    fileName: file.name,
    fileSizeBytes: file.size,
    format: validation.format,
    objectUrl,
    createdAt: Date.now(),
  };

  return { ok: true, asset };
}

export function revokeCustomModelAsset(asset: CustomModelAsset): void {
  try {
    URL.revokeObjectURL(asset.objectUrl);
  } catch {
    // Ignore revoke errors in non-browser test environments.
  }
}
