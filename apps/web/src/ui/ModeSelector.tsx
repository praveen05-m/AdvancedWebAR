import type { ARMode } from '../shared/types';

export interface ModeSelectorProps {
  mode: ARMode;
  isWebXRActive: boolean;
  onChangeMode: (mode: ARMode) => void;
  isDebugOpen: boolean;
  onToggleDebug: () => void;
}

export function ModeSelector({
  mode,
  isWebXRActive,
  onChangeMode,
  isDebugOpen,
  onToggleDebug,
}: ModeSelectorProps) {
  return (
    <header className="top-bar">
      <div className="brand-chip">
        <span className="brand-dot" />
        <span className="brand-name">AdvancedWebAR</span>
      </div>

      <nav className="mode-switcher" aria-label="AR Mode Selector">
        <button
          type="button"
          className={`mode-btn ${mode === 'model-ar' ? 'active' : ''}`}
          disabled={isWebXRActive}
          onClick={() => onChangeMode('model-ar')}
        >
          Model AR
        </button>
        <button
          type="button"
          className={`mode-btn ${mode === 'world-ar' ? 'active' : ''}`}
          onClick={() => onChangeMode('world-ar')}
        >
          World AR
        </button>
      </nav>

      <button
        type="button"
        className={`debug-toggle ${isDebugOpen ? 'active' : ''}`}
        onClick={onToggleDebug}
        aria-expanded={isDebugOpen}
        aria-controls="capability-debug-panel"
      >
        {isDebugOpen ? 'Hide Debug' : 'Capabilities'}
      </button>
    </header>
  );
}
