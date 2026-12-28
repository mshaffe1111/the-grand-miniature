/**
 * Frameless Editorial "Check for Updates" PWA Control.
 * Shared across Cover Colophon and TOC Footer.
 * Reports UP TO DATE • <buildId> without blind reloads, or flushes SW/CacheStorage
 * while strictly preserving localStorage save data when a newer build is detected.
 */

import React, { useState } from 'react';
import {
  applyAppUpdatePreservingSaves,
  checkForAppUpdate,
  type UpdateCheckResult,
} from './updateCheck';

export interface UpdateCheckControlProps {
  onPlayClick?: () => void;
}

export const UpdateCheckControl: React.FC<UpdateCheckControlProps> = ({
  onPlayClick,
}) => {
  const [busy, setBusy] = useState(false);
  const [applying, setApplying] = useState(false);
  const [result, setResult] = useState<UpdateCheckResult | null>(null);

  const handleCheck = async () => {
    if (busy || applying) return;
    onPlayClick?.();
    setBusy(true);
    const next = await checkForAppUpdate();
    setResult(next);
    setBusy(false);
  };

  const handleApply = async () => {
    if (applying) return;
    onPlayClick?.();
    setApplying(true);
    await applyAppUpdatePreservingSaves();
  };

  if (applying) {
    return (
      <span className="fb-update-status fb-tabular" role="status" aria-live="polite">
        Refreshing issue…
      </span>
    );
  }

  if (result?.status === 'update-available') {
    return (
      <button
        type="button"
        data-testid="apply-update-btn"
        className="fb-btn fb-update-link fb-update-link--available fb-tabular"
        aria-label={`Update available (${result.latestBuildId}). Apply update and reload while keeping saved progress`}
        onClick={() => void handleApply()}
      >
        UPDATE AVAILABLE • Apply ▸
      </button>
    );
  }

  if (result?.status === 'up-to-date') {
    return (
      <button
        type="button"
        className="fb-btn fb-update-link fb-update-link--current fb-tabular"
        aria-live="polite"
        onClick={() => void handleCheck()}
      >
        UP TO DATE • {result.buildId}
      </button>
    );
  }

  if (result?.status === 'offline') {
    return (
      <button
        type="button"
        className="fb-btn fb-update-link"
        aria-live="polite"
        onClick={() => void handleCheck()}
      >
        Offline • Retry Update Check
      </button>
    );
  }

  return (
    <button
      type="button"
      className="fb-btn fb-update-link"
      disabled={busy}
      onClick={() => void handleCheck()}
    >
      {busy ? 'Checking Edition…' : 'Check for Updates'}
    </button>
  );
};
