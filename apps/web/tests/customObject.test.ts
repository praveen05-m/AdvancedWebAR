import { describe, expect, it } from 'vitest';
import {
  MAX_MODEL_FILE_SIZE_BYTES,
  deriveDisplayNameFromFile,
  validateModelBuffer,
  validateWebARRocksDescriptor,
} from '../src/modules/custom-object';

function createGlbBuffer(magic = 0x46546c67, version = 2): ArrayBuffer {
  const buf = new ArrayBuffer(20);
  const view = new DataView(buf);
  view.setUint32(0, magic, true);
  view.setUint32(4, version, true);
  view.setUint32(8, 20, true);
  return buf;
}

describe('Custom Object & 3D Model Validation', () => {
  it('accepts a valid glTF 2.0 .glb binary buffer', () => {
    const result = validateModelBuffer('drone_v2.glb', 20, createGlbBuffer());
    expect(result).toEqual({ valid: true, format: 'glb' });
  });

  it('rejects .glb files with invalid magic header or wrong version', () => {
    const badMagic = validateModelBuffer(
      'fake.glb',
      20,
      createGlbBuffer(0x12345678, 2),
    );
    expect(badMagic.valid).toBe(false);

    const badVersion = validateModelBuffer(
      'legacy.glb',
      20,
      createGlbBuffer(0x46546c67, 1),
    );
    expect(badVersion.valid).toBe(false);
  });

  it('validates .gltf JSON assets and rejects invalid JSON or missing asset.version', () => {
    const validText = JSON.stringify({ asset: { version: '2.0' }, scenes: [] });
    const validBuf = new TextEncoder().encode(validText).buffer;
    expect(validateModelBuffer('part.gltf', validBuf.byteLength, validBuf)).toEqual({
      valid: true,
      format: 'gltf',
    });

    const missingAsset = new TextEncoder().encode(JSON.stringify({ nodes: [] })).buffer;
    expect(
      validateModelBuffer('broken.gltf', missingAsset.byteLength, missingAsset).valid,
    ).toBe(false);
  });

  it('rejects unsupported extensions and oversized files', () => {
    const buf = createGlbBuffer();
    expect(validateModelBuffer('mesh.obj', 20, buf).valid).toBe(false);
    expect(
      validateModelBuffer('huge.glb', MAX_MODEL_FILE_SIZE_BYTES + 1, buf).valid,
    ).toBe(false);
  });

  it('validates WebAR.rocks target descriptor JSON cleanly', () => {
    expect(
      validateWebARRocksDescriptor(
        JSON.stringify({ label: 'Coffee Mug', layers: [] }),
      ),
    ).toEqual({ valid: true, label: 'Coffee Mug' });

    expect(validateWebARRocksDescriptor('{"unrelated": true}').valid).toBe(false);
    expect(validateWebARRocksDescriptor('{bad json').valid).toBe(false);
  });

  it('derives clean display names from uploaded filenames', () => {
    expect(deriveDisplayNameFromFile('industrial_pump-01.glb')).toBe(
      'industrial pump 01',
    );
  });
});
