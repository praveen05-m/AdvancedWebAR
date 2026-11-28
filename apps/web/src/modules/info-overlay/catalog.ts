import type { ModelAssetId } from '../../shared/types';
import type { CustomObjectRegistration } from '../custom-object/registry';

export interface ObjectInfoEntry {
  key: string;
  displayName: string;
  category: string;
  summary: string;
  specs: Record<string, string>;
  trackabilityNote: string;
  recommendedModelId: ModelAssetId;
  isCustomRegistered?: boolean;
}

/**
 * Separate object information data catalog decoupled from detection, tracking, and rendering.
 */
export const OBJECT_INFO_CATALOG: Record<string, ObjectInfoEntry> = {
  cup: {
    key: 'cup',
    displayName: 'Ceramic / Beverage Cup',
    category: 'Drinkware / Everyday Object',
    summary:
      'Cylindrical tabletop container commonly used as a benchmark target for AR placement and annotation demos.',
    specs: {
      'Typical Height': '9–12 cm',
      'Detector Class': 'COCO #47 (cup)',
      'Pose Precision': '2D NN Box (6DoF requires trained 3D target)',
    },
    trackabilityNote: 'Supported via pretrained COCO-SSD (2D detection + smoothed overlay).',
    recommendedModelId: 'beacon',
  },
  bottle: {
    key: 'bottle',
    displayName: 'Water / Beverage Bottle',
    category: 'Container / Consumer Product',
    summary:
      'Vertical cylindrical vessel suited for product-info AR callouts, nutritional specs, or industrial packaging demos.',
    specs: {
      'Typical Height': '18–26 cm',
      'Detector Class': 'COCO #44 (bottle)',
      'Lighting Tip': 'Matte labels track more reliably than clear glass',
    },
    trackabilityNote: 'Supported via pretrained COCO-SSD (2D detection + smoothed overlay).',
    recommendedModelId: 'beacon',
  },
  'cell phone': {
    key: 'cell phone',
    displayName: 'Smartphone / Mobile Device',
    category: 'Consumer Electronics',
    summary:
      'Handheld compute device with camera, IMU, and display sensors.',
    specs: {
      'Form Factor': 'Rectangular slate (~14–16 cm)',
      'Detector Class': 'COCO #77 (cell phone)',
      'Overlay Use': 'Hardware diagnostics & spec inspection',
    },
    trackabilityNote: 'Supported via pretrained COCO-SSD (2D detection + smoothed overlay).',
    recommendedModelId: 'calibration-rig',
  },
  laptop: {
    key: 'laptop',
    displayName: 'Laptop Workstation',
    category: 'Computing Hardware',
    summary:
      'Portable workstation suitable for demonstrating multi-part technical callouts and spatial maintenance guides.',
    specs: {
      'Display Class': '13"–16" hinged chassis',
      'Detector Class': 'COCO #73 (laptop)',
      'Overlay Use': 'Port guides & thermal/hardware callouts',
    },
    trackabilityNote: 'Supported via pretrained COCO-SSD (2D detection + smoothed overlay).',
    recommendedModelId: 'calibration-rig',
  },
  keyboard: {
    key: 'keyboard',
    displayName: 'Desktop Keyboard',
    category: 'Input Peripheral',
    summary:
      'Tactile input peripheral with high-contrast keycap geometry that provides strong visual features.',
    specs: {
      'Feature Density': 'High (repeating high-contrast edges)',
      'Detector Class': 'COCO #76 (keyboard)',
      'Overlay Use': 'Shortcut guide or layout annotation',
    },
    trackabilityNote: 'Supported via pretrained COCO-SSD (2D detection + smoothed overlay).',
    recommendedModelId: 'calibration-rig',
  },
  mouse: {
    key: 'mouse',
    displayName: 'Computer Mouse',
    category: 'Input Peripheral',
    summary:
      'Compact pointing device typically positioned on a desk surface alongside keyboards and laptops.',
    specs: {
      'Typical Length': '10–13 cm',
      'Detector Class': 'COCO #74 (mouse)',
    },
    trackabilityNote: 'Supported via pretrained COCO-SSD (2D detection + smoothed overlay).',
    recommendedModelId: 'beacon',
  },
  book: {
    key: 'book',
    displayName: 'Printed Book / Manual',
    category: 'Print Media / Reference',
    summary:
      'Planar textured object ideal for interactive AR diagrams, technical manuals, and educational overlays.',
    specs: {
      'Surface Geometry': 'Planar / rectangular cover',
      'Detector Class': 'COCO #84 (book)',
    },
    trackabilityNote: 'Supported via pretrained COCO-SSD (2D detection + smoothed overlay).',
    recommendedModelId: 'pavilion',
  },
  chair: {
    key: 'chair',
    displayName: 'Seating / Chair',
    category: 'Furniture & Interior',
    summary:
      'Room-scale furniture target demonstrating interior spatial overlays and scale inspection.',
    specs: {
      'Typical Height': '75–100 cm',
      'Detector Class': 'COCO #62 (chair)',
    },
    trackabilityNote: 'Supported via pretrained COCO-SSD (2D detection + smoothed overlay).',
    recommendedModelId: 'pavilion',
  },
  'potted plant': {
    key: 'potted plant',
    displayName: 'Potted Plant',
    category: 'Botanical / Decor',
    summary:
      'Organic indoor specimen demonstrating care-guide AR overlays (hydration, sunlight, species notes).',
    specs: {
      'Detector Class': 'COCO #64 (potted plant)',
      'Texture Profile': 'High organic complexity',
    },
    trackabilityNote: 'Supported via pretrained COCO-SSD (2D detection + smoothed overlay).',
    recommendedModelId: 'pavilion',
  },
  clock: {
    key: 'clock',
    displayName: 'Wall / Desk Clock',
    category: 'Timepiece / Instrument',
    summary:
      'Circular or rectangular analog/digital timepiece suitable for dial inspection overlays.',
    specs: {
      'Detector Class': 'COCO #85 (clock)',
    },
    trackabilityNote: 'Supported via pretrained COCO-SSD (2D detection + smoothed overlay).',
    recommendedModelId: 'calibration-rig',
  },
  backpack: {
    key: 'backpack',
    displayName: 'Backpack / Carry Gear',
    category: 'Personal Gear',
    summary: 'Soft-shell portable bag tracked across camera frames.',
    specs: {
      'Detector Class': 'COCO #27 (backpack)',
    },
    trackabilityNote: 'Supported via pretrained COCO-SSD (2D detection + smoothed overlay).',
    recommendedModelId: 'beacon',
  },
  tv: {
    key: 'tv',
    displayName: 'Display Monitor / TV',
    category: 'Display Hardware',
    summary: 'Large rectangular screen target for AV setup or diagnostics overlays.',
    specs: {
      'Detector Class': 'COCO #72 (tv)',
    },
    trackabilityNote: 'Supported via pretrained COCO-SSD (2D detection + smoothed overlay).',
    recommendedModelId: 'calibration-rig',
  },
};

/**
 * Resolves rich object information for a detected class or custom target ID.
 * Custom registrations take precedence over built-in catalog entries.
 */
export function resolveObjectInfo(
  className: string,
  customRegistrations: CustomObjectRegistration[] = [],
): ObjectInfoEntry {
  const normalized = className.trim().toLowerCase();

  const customMatch = customRegistrations.find(
    (entry) => entry.matchKey.trim().toLowerCase() === normalized,
  );
  if (customMatch) {
    return {
      key: normalized,
      displayName: customMatch.displayName,
      category: customMatch.category,
      summary: customMatch.summary,
      specs: customMatch.specs,
      trackabilityNote: customMatch.webarRocksModelUrl
        ? 'Custom target registered with external WebAR.rocks descriptor.'
        : `Custom metadata mapped onto supported COCO class "${customMatch.matchKey}".`,
      recommendedModelId: customMatch.attachedModelAssetId ?? 'beacon',
      isCustomRegistered: true,
    };
  }

  const builtin = OBJECT_INFO_CATALOG[normalized];
  if (builtin) {
    return builtin;
  }

  // Fallback for valid COCO detections not explicitly authored in OBJECT_INFO_CATALOG
  const titled = normalized
    ? normalized.replace(/\b\w/g, (c) => c.toUpperCase())
    : 'Unclassified Object';

  return {
    key: normalized,
    displayName: titled,
    category: 'Pretrained COCO Detection',
    summary: `Detected via pretrained COCO-SSD ("${normalized}"). Register custom metadata in Custom Assets to enrich this object's overlay card.`,
    specs: {
      'Detector Class': normalized || 'unknown',
      'Catalog Status': 'No custom spec sheet registered',
    },
    trackabilityNote:
      'Detected by pretrained COCO-SSD (2D detection + smoothed overlay, not 6DoF).',
    recommendedModelId: 'beacon',
  };
}
