import { useEffect, useState } from 'react';
import type { CustomObjectRegistration } from '../custom-object/registry';
import { mapVideoBBoxToCoverViewport } from '../object-tracking/tracker';
import type { TrackedObject } from '../object-tracking/types';
import { resolveObjectInfo } from './catalog';

export interface InfoOverlayHUDProps {
  tracks: TrackedObject[];
  selectedTrackId: string | null;
  attachedModelsByTrack: Record<string, string>;
  customRegistrations: CustomObjectRegistration[];
  videoDimensions?: { width: number; height: number } | null;
  onSelectTrack: (trackId: string | null) => void;
  onAttachModelToTrack: (trackId: string) => void;
  onDetachModelFromTrack: (trackId: string) => void;
}

/**
 * Renders live tracking bounding boxes aligned to the camera viewport
 * and an expandable technical Information Card for the selected tracked object.
 */
export function InfoOverlayHUD({
  tracks,
  selectedTrackId,
  attachedModelsByTrack,
  customRegistrations,
  videoDimensions,
  onSelectTrack,
  onAttachModelToTrack,
  onDetachModelFromTrack,
}: InfoOverlayHUDProps) {
  const [cardDismissed, setCardDismissed] = useState(false);
  const [viewport, setViewport] = useState(() => ({
    width: typeof window !== 'undefined' ? window.innerWidth : 0,
    height: typeof window !== 'undefined' ? window.innerHeight : 0,
  }));

  useEffect(() => {
    const handleResize = () => {
      setViewport({ width: window.innerWidth, height: window.innerHeight });
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const selectedTrack =
    tracks.find((t) => t.trackId === selectedTrackId) ?? tracks[0] ?? null;
  const selectedInfo = selectedTrack
    ? resolveObjectInfo(selectedTrack.className, customRegistrations)
    : null;

  return (
    <>
      {/* Live normalized bounding boxes aligned to object-fit: cover camera feed */}
      <div className="tracking-bbox-layer" aria-label="Detected Object Boxes">
        {tracks.map((track) => {
          const info = resolveObjectInfo(track.className, customRegistrations);
          const isSelected = selectedTrack?.trackId === track.trackId;
          const [x, y, w, h] = videoDimensions
            ? mapVideoBBoxToCoverViewport(
                track.bbox,
                videoDimensions.width,
                videoDimensions.height,
                viewport.width,
                viewport.height,
              )
            : track.bbox;
          const confidencePct = Math.round(track.confidence * 100);
          const hasAttachment = Boolean(attachedModelsByTrack[track.trackId]);

          return (
            <button
              key={track.trackId}
              type="button"
              className={`bbox-frame ${isSelected ? 'selected' : ''} ${
                track.state === 'lost' ? 'lost' : ''
              }`}
              style={{
                left: `${x * 100}%`,
                top: `${y * 100}%`,
                width: `${w * 100}%`,
                height: `${h * 100}%`,
              }}
              onClick={() => {
                setCardDismissed(false);
                onSelectTrack(track.trackId);
              }}
            >
              <span className="bbox-tag">
                <strong>{info.displayName}</strong> · {confidencePct}% ·{' '}
                {track.trackId}
                {hasAttachment ? ' · 3D Attached' : ''}
              </span>
            </button>
          );
        })}
      </div>

      {/* Selected Object Information Card */}
      {selectedTrack && selectedInfo && !cardDismissed && (
        <aside className="info-card" aria-label="Tracked Object Information">
          <div className="info-card-header">
            <div>
              <span className="badge badge-info">
                {selectedInfo.category.toUpperCase()}
              </span>
              <h3>{selectedInfo.displayName}</h3>
            </div>
            <div className="info-card-meta">
              <span className="count-pill">
                {Math.round(selectedTrack.confidence * 100)}% ·{' '}
                {selectedTrack.poseMode === '6dof-neural'
                  ? '6DoF Pose'
                  : '2D NN Overlay'}
              </span>
              <button
                type="button"
                className="btn-ghost-sm"
                aria-label="Hide object info card"
                onClick={() => setCardDismissed(true)}
              >
                ×
              </button>
            </div>
          </div>

          <p className="info-card-summary">{selectedInfo.summary}</p>

          <dl className="info-specs">
            {Object.entries(selectedInfo.specs).map(([k, v]) => (
              <div key={k} className="info-spec-row">
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>

          <p className="info-honesty-note">{selectedInfo.trackabilityNote}</p>

          <div className="action-row">
            {attachedModelsByTrack[selectedTrack.trackId] ? (
              <button
                type="button"
                className="btn-danger-sm"
                onClick={() => onDetachModelFromTrack(selectedTrack.trackId)}
              >
                Detach 3D Model
              </button>
            ) : (
              <button
                type="button"
                className="btn-primary"
                onClick={() => onAttachModelToTrack(selectedTrack.trackId)}
              >
                Attach Selected 3D Model
              </button>
            )}
          </div>
        </aside>
      )}
    </>
  );
}
