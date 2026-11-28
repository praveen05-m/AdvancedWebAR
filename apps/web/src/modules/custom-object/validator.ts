export const MAX_MODEL_FILE_SIZE_BYTES = 25 * 1024 * 1024; // 25 MB

export interface ModelValidationResult {
  valid: boolean;
  format?: 'glb' | 'gltf';
  error?: string;
}

export interface WebARRocksDescriptorValidationResult {
  valid: boolean;
  label?: string;
  error?: string;
}

/**
 * Validates a client-uploaded 3D model file (.glb or .gltf) before passing it
 * to Three.js GLTFLoader. Checks extension, size cap, and binary/JSON headers.
 */
export function validateModelBuffer(
  fileName: string,
  sizeBytes: number,
  buffer: ArrayBuffer,
): ModelValidationResult {
  const lowerName = fileName.trim().toLowerCase();
  const isGlb = lowerName.endsWith('.glb');
  const isGltf = lowerName.endsWith('.gltf');

  if (!isGlb && !isGltf) {
    return {
      valid: false,
      error: 'Only .glb and .gltf 3D model files are supported.',
    };
  }

  if (sizeBytes <= 0) {
    return {
      valid: false,
      error: 'Uploaded file is empty.',
    };
  }

  if (sizeBytes > MAX_MODEL_FILE_SIZE_BYTES) {
    return {
      valid: false,
      error: `Model exceeds the ${MAX_MODEL_FILE_SIZE_BYTES / (1024 * 1024)} MB client-side limit.`,
    };
  }

  if (isGlb) {
    if (buffer.byteLength < 12) {
      return {
        valid: false,
        error: 'Invalid .glb file: header is shorter than 12 bytes.',
      };
    }
    const view = new DataView(buffer);
    // Little-endian ASCII "glTF" === 0x46546C67
    const magic = view.getUint32(0, true);
    const version = view.getUint32(4, true);
    if (magic !== 0x46546c67) {
      return {
        valid: false,
        error: 'Invalid .glb file: missing binary glTF magic header.',
      };
    }
    if (version !== 2) {
      return {
        valid: false,
        error: `Unsupported .glb version (${version}); glTF 2.0 is required.`,
      };
    }
    return { valid: true, format: 'glb' };
  }

  // .gltf JSON validation
  try {
    const text = new TextDecoder().decode(buffer);
    const parsed = JSON.parse(text) as { asset?: { version?: string } };
    if (!parsed || typeof parsed !== 'object' || !parsed.asset?.version) {
      return {
        valid: false,
        error: 'Invalid .gltf file: missing required "asset.version" field.',
      };
    }
    return { valid: true, format: 'gltf' };
  } catch {
    return {
      valid: false,
      error: 'Invalid .gltf file: unable to parse JSON content.',
    };
  }
}

export async function validateModelFile(
  file: File,
): Promise<ModelValidationResult> {
  const buffer = await file.arrayBuffer();
  return validateModelBuffer(file.name, file.size, buffer);
}

/**
 * Validates an optional user-supplied WebAR.rocks.object neural-network JSON
 * descriptor before passing its URL/config to the isolated adapter.
 */
export function validateWebARRocksDescriptor(
  jsonText: string,
): WebARRocksDescriptorValidationResult {
  try {
    const parsed = JSON.parse(jsonText) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { valid: false, error: 'Descriptor must be a JSON object.' };
    }
    const hasNeuralStructure =
      'layers' in parsed || 'neuralNetwork' in parsed || 'modelUrl' in parsed;
    if (!hasNeuralStructure) {
      return {
        valid: false,
        error:
          'JSON does not appear to be a valid WebAR.rocks neural model or target descriptor (expected layers, neuralNetwork, or modelUrl).',
      };
    }
    const label =
      typeof parsed.label === 'string' && parsed.label.trim().length > 0
        ? parsed.label.trim()
        : undefined;
    return { valid: true, label };
  } catch {
    return { valid: false, error: 'Invalid JSON syntax in target descriptor.' };
  }
}
