import { describe, expect, it } from 'vitest';
import {
  OBJECT_INFO_CATALOG,
  resolveObjectInfo,
} from '../src/modules/info-overlay';

describe('Information Overlay Catalog', () => {
  it('resolves built-in catalog entries for supported COCO classes', () => {
    const cup = resolveObjectInfo('cup');
    expect(cup.displayName).toBe(OBJECT_INFO_CATALOG.cup.displayName);
    expect(cup.category).toContain('Drinkware');
    expect(cup.isCustomRegistered).toBeFalsy();
  });

  it('prioritizes user-registered custom metadata over built-in catalog entries', () => {
    const custom = resolveObjectInfo('cup', [
      {
        id: 'reg-1',
        matchKey: 'cup',
        displayName: 'Lab Reference Beaker',
        category: 'Laboratory Equipment',
        summary: 'Calibrated borosilicate beaker used in AR testing.',
        specs: { Capacity: '500 ml' },
        attachedModelAssetId: 'calibration-rig',
        createdAt: Date.now(),
      },
    ]);

    expect(custom.displayName).toBe('Lab Reference Beaker');
    expect(custom.category).toBe('Laboratory Equipment');
    expect(custom.recommendedModelId).toBe('calibration-rig');
    expect(custom.isCustomRegistered).toBe(true);
  });

  it('returns an honest fallback entry for uncatalogued COCO detections', () => {
    const fallback = resolveObjectInfo('umbrella');
    expect(fallback.displayName).toBe('Umbrella');
    expect(fallback.trackabilityNote).toContain('not 6DoF');
  });
});
