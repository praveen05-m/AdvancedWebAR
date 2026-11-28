import { useState, type ChangeEvent, type FormEvent } from 'react';
import { MODEL_PRESETS } from '../../shared/models';
import type { CustomModelAsset, ModelAssetId } from '../../shared/types';
import { FEATURED_COCO_CLASSES } from '../object-tracking/detectors/cocoSsdDetector';
import {
  createValidatedCustomModelAsset,
  type CustomObjectRegistration,
} from './registry';

export interface CustomObjectDrawerProps {
  isOpen: boolean;
  customModels: CustomModelAsset[];
  customRegistrations: CustomObjectRegistration[];
  onClose: () => void;
  onAddCustomModel: (asset: CustomModelAsset) => void;
  onRemoveCustomModel: (assetId: string) => void;
  onAddCustomRegistration: (registration: CustomObjectRegistration) => void;
  onRemoveCustomRegistration: (id: string) => void;
}

export function CustomObjectDrawer({
  isOpen,
  customModels,
  customRegistrations,
  onClose,
  onAddCustomModel,
  onRemoveCustomModel,
  onAddCustomRegistration,
  onRemoveCustomRegistration,
}: CustomObjectDrawerProps) {
  const [activeTab, setActiveTab] = useState<'models' | 'objects'>('models');
  const [modelNameInput, setModelNameInput] = useState('');
  const [uploadStatus, setUploadStatus] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Custom object metadata registration state
  const [matchKey, setMatchKey] = useState<string>('cup');
  const [displayName, setDisplayName] = useState('');
  const [category, setCategory] = useState('');
  const [summary, setSummary] = useState('');
  const [specKey, setSpecKey] = useState('Material');
  const [specValue, setSpecValue] = useState('');
  const [attachedModelId, setAttachedModelId] = useState<ModelAssetId>('beacon');
  const [webarRocksModelUrl, setWebarRocksModelUrl] = useState('');
  const [regError, setRegError] = useState<string | null>(null);

  if (!isOpen) {
    return null;
  }

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setUploadError(null);
    setUploadStatus('Validating 3D asset...');

    const outcome = await createValidatedCustomModelAsset(file, modelNameInput);
    if (!outcome.ok || !outcome.asset) {
      setUploadStatus(null);
      setUploadError(outcome.error ?? 'Failed to validate model file.');
      return;
    }

    onAddCustomModel(outcome.asset);
    setModelNameInput('');
    setUploadStatus(
      `Loaded "${outcome.asset.name}" (.${outcome.asset.format}, ${(
        outcome.asset.fileSizeBytes / 1024
      ).toFixed(1)} KB). Now available in Model AR, World AR, and Object Tracking.`,
    );
  };

  const handleRegisterObject = (event: FormEvent) => {
    event.preventDefault();
    setRegError(null);

    if (!displayName.trim() || !category.trim() || !summary.trim()) {
      setRegError('Display name, category, and summary are required.');
      return;
    }

    const trimmedUrl = webarRocksModelUrl.trim();
    if (trimmedUrl && !/^https?:\/\/.+\.json(\?.*)?$/i.test(trimmedUrl)) {
      setRegError(
        'WebAR.rocks model URL must be a valid http(s) URL pointing to a .json neural model file.',
      );
      return;
    }

    const specs: Record<string, string> = {
      'Target Key': matchKey,
    };
    if (specKey.trim() && specValue.trim()) {
      specs[specKey.trim()] = specValue.trim();
    }

    const created: CustomObjectRegistration = {
      id: `obj-reg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      matchKey: matchKey.trim().toLowerCase(),
      displayName: displayName.trim(),
      category: category.trim(),
      summary: summary.trim(),
      specs,
      attachedModelAssetId: attachedModelId,
      webarRocksModelUrl: trimmedUrl || undefined,
      createdAt: Date.now(),
    };

    onAddCustomRegistration(created);
    setDisplayName('');
    setCategory('');
    setSummary('');
    setSpecValue('');
    setWebarRocksModelUrl('');
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Custom Assets and Object Registration"
    >
      <div className="modal-sheet">
        <div className="modal-header">
          <h2>Custom 3D Models &amp; Object Registry</h2>
          <button type="button" className="btn-ghost-sm" onClick={onClose}>
            Close
          </button>
        </div>

        <div className="segmented-mini" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'models'}
            className={activeTab === 'models' ? 'active' : ''}
            onClick={() => setActiveTab('models')}
          >
            Upload 3D Model (.GLB/.GLTF)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'objects'}
            className={activeTab === 'objects' ? 'active' : ''}
            onClick={() => setActiveTab('objects')}
          >
            Register Object Info
          </button>
        </div>

        {activeTab === 'models' ? (
          <div className="modal-body">
            <p className="dock-hint">
              Upload a local <code>.glb</code> or <code>.gltf</code> 3D asset (max 25
              MB). Validated locally in your browser (never uploaded to an external
              server) and auto-normalized to AR scale.
            </p>

            <div className="form-field">
              <label htmlFor="custom-model-name">Optional Display Name</label>
              <input
                id="custom-model-name"
                type="text"
                placeholder="e.g. Industrial Valve"
                value={modelNameInput}
                onChange={(e) => setModelNameInput(e.target.value)}
              />
            </div>

            <label className="file-upload-btn">
              <span>Choose .GLB / .GLTF File</span>
              <input
                type="file"
                accept=".glb,.gltf,model/gltf-binary,model/gltf+json"
                onChange={(e) => void handleFileChange(e)}
              />
            </label>

            {uploadStatus && <p className="tone-ok status-msg">{uploadStatus}</p>}
            {uploadError && <div className="alert-banner">{uploadError}</div>}

            <div className="registered-list">
              <h3>Uploaded Models ({customModels.length})</h3>
              {customModels.length === 0 ? (
                <p className="dock-hint">No custom 3D models uploaded yet.</p>
              ) : (
                customModels.map((model) => (
                  <div key={model.id} className="registered-item">
                    <div>
                      <strong>{model.name}</strong>
                      <span className="item-sub">
                        {model.fileName} · {(model.fileSizeBytes / 1024).toFixed(1)} KB
                      </span>
                    </div>
                    <button
                      type="button"
                      className="btn-danger-sm"
                      onClick={() => onRemoveCustomModel(model.id)}
                    >
                      Remove
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        ) : (
          <form className="modal-body" onSubmit={handleRegisterObject}>
            <p className="dock-hint">
              Customize the Information Overlay for any supported COCO object class,
              or register an external trained WebAR.rocks <code>.json</code> neural
              model URL. Note: detecting brand-new physical object classes outside
              COCO-80 requires training a custom neural model offline.
            </p>

            <div className="form-grid">
              <div className="form-field">
                <label htmlFor="reg-match-key">Supported Class / Target Key</label>
                <select
                  id="reg-match-key"
                  value={matchKey}
                  onChange={(e) => setMatchKey(e.target.value)}
                >
                  {FEATURED_COCO_CLASSES.map((cls) => (
                    <option key={cls} value={cls}>
                      {cls} (COCO pretrained)
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-field">
                <label htmlFor="reg-display-name">Display Name</label>
                <input
                  id="reg-display-name"
                  type="text"
                  placeholder="e.g. Lab Calibration Mug"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  required
                />
              </div>

              <div className="form-field">
                <label htmlFor="reg-category">Category</label>
                <input
                  id="reg-category"
                  type="text"
                  placeholder="e.g. Test Benchmark Asset"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  required
                />
              </div>

              <div className="form-field">
                <label htmlFor="reg-attached-model">Default 3D Model</label>
                <select
                  id="reg-attached-model"
                  value={attachedModelId}
                  onChange={(e) => setAttachedModelId(e.target.value)}
                >
                  {MODEL_PRESETS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                  {customModels.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} (.{m.format})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="form-field">
              <label htmlFor="reg-summary">Description / Overlay Summary</label>
              <textarea
                id="reg-summary"
                rows={2}
                placeholder="Information displayed when this object is recognized..."
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                required
              />
            </div>

            <div className="form-grid">
              <div className="form-field">
                <label htmlFor="reg-spec-key">Spec Label</label>
                <input
                  id="reg-spec-key"
                  type="text"
                  value={specKey}
                  onChange={(e) => setSpecKey(e.target.value)}
                />
              </div>
              <div className="form-field">
                <label htmlFor="reg-spec-val">Spec Value</label>
                <input
                  id="reg-spec-val"
                  type="text"
                  placeholder="e.g. Anodized Aluminum"
                  value={specValue}
                  onChange={(e) => setSpecValue(e.target.value)}
                />
              </div>
            </div>

            <div className="form-field">
              <label htmlFor="reg-rocks-url">
                Optional WebAR.rocks Trained Model URL (.json)
              </label>
              <input
                id="reg-rocks-url"
                type="url"
                placeholder="https://example.com/models/custom-object.json"
                value={webarRocksModelUrl}
                onChange={(e) => setWebarRocksModelUrl(e.target.value)}
              />
            </div>

            {regError && <div className="alert-banner">{regError}</div>}

            <button type="submit" className="btn-primary">
              Save Custom Object Metadata
            </button>

            <div className="registered-list">
              <h3>Custom Registered Objects ({customRegistrations.length})</h3>
              {customRegistrations.map((reg) => (
                <div key={reg.id} className="registered-item">
                  <div>
                    <strong>{reg.displayName}</strong>
                    <span className="item-sub">
                      Key: {reg.matchKey} · {reg.category}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="btn-danger-sm"
                    onClick={() => onRemoveCustomRegistration(reg.id)}
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
