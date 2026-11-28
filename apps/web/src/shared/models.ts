import type { ModelPreset, ModelPresetId } from './types';

export const MODEL_PRESETS: ModelPreset[] = [
  {
    id: 'beacon',
    name: 'Survey Beacon',
    description: 'Multi-part spatial reference beacon with rotating scanner ring.',
    accentColor: '#38bdf8',
    defaultScale: 1,
  },
  {
    id: 'pavilion',
    name: 'Modular Pavilion',
    description: 'Architectural miniature with cantilevered roof and illuminated core.',
    accentColor: '#a78bfa',
    defaultScale: 1,
  },
  {
    id: 'calibration-rig',
    name: 'Calibration Rig',
    description: 'Axis-marked engineering cube for scale and orientation checks.',
    accentColor: '#34d399',
    defaultScale: 1,
  },
];

export const MODEL_PRESET_MAP: Record<ModelPresetId, ModelPreset> =
  MODEL_PRESETS.reduce(
    (acc, preset) => {
      acc[preset.id] = preset;
      return acc;
    },
    {} as Record<ModelPresetId, ModelPreset>,
  );
