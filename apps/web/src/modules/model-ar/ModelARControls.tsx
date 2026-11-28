import { MODEL_PRESETS } from '../../shared/models';
import type {
  ModelInteractionMode,
  ModelPresetId,
  PlacedModelInstance,
} from '../../shared/types';

export interface ModelARControlsProps {
  activePresetId: ModelPresetId;
  interactionMode: ModelInteractionMode;
  selectedModel: PlacedModelInstance | null;
  totalModels: number;
  autoSpin: boolean;
  onSelectPreset: (presetId: ModelPresetId) => void;
  onChangeInteractionMode: (mode: ModelInteractionMode) => void;
  onUpdateSelected: (patch: Partial<Pick<PlacedModelInstance, 'rotationY' | 'scale'>>) => void;
  onToggleAutoSpin: () => void;
  onDeleteSelected: () => void;
  onResetScene: () => void;
}

export function ModelARControls({
  activePresetId,
  interactionMode,
  selectedModel,
  totalModels,
  autoSpin,
  onSelectPreset,
  onChangeInteractionMode,
  onUpdateSelected,
  onToggleAutoSpin,
  onDeleteSelected,
  onResetScene,
}: ModelARControlsProps) {
  const rotationDeg = selectedModel
    ? Math.round(((selectedModel.rotationY * 180) / Math.PI + 360) % 360)
    : 0;

  return (
    <section className="control-dock" aria-label="Model AR Controls">
      <div className="dock-header">
        <div>
          <span className="badge badge-info">MODEL AR — R3F STAGE</span>
          <p className="dock-hint">
            {interactionMode === 'place'
              ? 'Tap the grid floor to place a model. Tap any model to select it.'
              : 'Drag to orbit, pinch to zoom, and tap a model to transform it.'}
          </p>
        </div>
        <span className="count-pill">{totalModels} placed</span>
      </div>

      {/* Model preset pills */}
      <div className="pill-row" role="group" aria-label="3D Model Presets">
        {MODEL_PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            className={`pill-btn ${activePresetId === preset.id ? 'active' : ''}`}
            onClick={() => onSelectPreset(preset.id)}
          >
            <span
              className="color-dot"
              style={{ backgroundColor: preset.accentColor }}
            />
            {preset.name}
          </button>
        ))}
      </div>

      {/* Interaction toggle + scene actions */}
      <div className="action-row">
        <div className="segmented-mini" role="group" aria-label="Stage Interaction Mode">
          <button
            type="button"
            className={interactionMode === 'place' ? 'active' : ''}
            onClick={() => onChangeInteractionMode('place')}
          >
            Tap to Place
          </button>
          <button
            type="button"
            className={interactionMode === 'inspect' ? 'active' : ''}
            onClick={() => onChangeInteractionMode('inspect')}
          >
            Inspect
          </button>
        </div>

        <button type="button" className="btn-ghost" onClick={onToggleAutoSpin}>
          {autoSpin ? 'Stop Spin' : 'Auto-Spin'}
        </button>

        <button type="button" className="btn-ghost" onClick={onResetScene}>
          Reset
        </button>
      </div>

      {/* Transform controls for selected model */}
      {selectedModel && (
        <div className="inspector-box">
          <div className="slider-group">
            <label htmlFor="model-scale">
              Scale <strong>{selectedModel.scale.toFixed(2)}x</strong>
            </label>
            <input
              id="model-scale"
              type="range"
              min={0.4}
              max={2.0}
              step={0.05}
              value={selectedModel.scale}
              onChange={(e) =>
                onUpdateSelected({ scale: Number(e.target.value) })
              }
            />
          </div>

          <div className="slider-group">
            <label htmlFor="model-rotation">
              Rotate Y <strong>{rotationDeg}°</strong>
            </label>
            <input
              id="model-rotation"
              type="range"
              min={0}
              max={360}
              step={5}
              value={rotationDeg}
              onChange={(e) =>
                onUpdateSelected({
                  rotationY: (Number(e.target.value) * Math.PI) / 180,
                })
              }
            />
          </div>

          <button
            type="button"
            className="btn-danger-sm"
            onClick={onDeleteSelected}
          >
            Remove Selected
          </button>
        </div>
      )}
    </section>
  );
}
