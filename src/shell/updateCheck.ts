/**
 * Smart Non-Boxy PWA Update Checker for THE GRAND MINIATURE.
 * - Fetches resolveAssetUrl('./version.json') with cache: 'no-store'
 * - Compares against the buildId captured when the app booted
 * - Reports UP TO DATE without blind reloads; when newer, flushes Service Workers
 *   and CacheStorage while preserving 100% of localStorage save progress before reloading.
 */

import { resolveAssetUrl } from '../contracts/puzzle';

export interface BuildVersionInfo {
  buildId: string;
  builtAt?: string;
}

export type UpdateCheckResult =
  | { status: 'up-to-date'; buildId: string }
  | { status: 'update-available'; currentBuildId: string | null; latestBuildId: string }
  | { status: 'offline' };

const VERSION_PATH = './version.json';

let capturedBootBuildId: string | null = null;
let bootFetchPromise: Promise<string | null> | null = null;

function parseVersionPayload(raw: unknown): BuildVersionInfo | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.buildId !== 'string' || obj.buildId.trim().length === 0) {
    return null;
  }
  return {
    buildId: obj.buildId.trim(),
    builtAt: typeof obj.builtAt === 'string' ? obj.builtAt : undefined,
  };
}

/**
 * Reads the build ID baked directly into index.html (<meta name="gm-build-id" content="...">).
 * Prevents a stale Service-Worker-cached bundle from misreading a live network-only version.json
 * as its own boot build ID on GitHub Pages!
 */
export function readBakedBuildIdFromDocument(): string | null {
  if (typeof document === 'undefined') return null;
  const meta = document.querySelector<HTMLMetaElement>('meta[name="gm-build-id"]');
  const content = meta?.getAttribute('content')?.trim();
  return content && content.length > 0 ? content : null;
}

/**
 * Captures the buildId of the currently running bundle once on mount.
 * Prefers the baked <meta name="gm-build-id"> in index.html; falls back to ./version.json fetch.
 */
export function captureInitialBuildId(): Promise<string | null> {
  if (capturedBootBuildId !== null) {
    return Promise.resolve(capturedBootBuildId);
  }
  const baked = readBakedBuildIdFromDocument();
  if (baked) {
    capturedBootBuildId = baked;
    return Promise.resolve(baked);
  }
  if (bootFetchPromise) {
    return bootFetchPromise;
  }

  bootFetchPromise = (async () => {
    try {
      if (typeof fetch !== 'function') return null;
      const res = await fetch(resolveAssetUrl(VERSION_PATH), { cache: 'default' });
      if (!res.ok) return null;
      const parsed = parseVersionPayload(await res.json());
      if (parsed) {
        capturedBootBuildId = parsed.buildId;
        return parsed.buildId;
      }
      return null;
    } catch {
      return null;
    } finally {
      bootFetchPromise = null;
    }
  })();

  return bootFetchPromise;
}

export function getLoadedBuildId(): string | null {
  return capturedBootBuildId;
}

/** Internal test helper to isolate unit test cases cleanly */
export function resetUpdateCheckStateForTest(): void {
  capturedBootBuildId = null;
  bootFetchPromise = null;
}

/**
 * Checks the server for a newer version.json with cache: 'no-store'.
 * Never triggers a reload by itself.
 */
export async function checkForAppUpdate(): Promise<UpdateCheckResult> {
  try {
    if (typeof fetch !== 'function') {
      return { status: 'offline' };
    }

    const baseBuildId = capturedBootBuildId ?? (await captureInitialBuildId());
    const baseUrl = resolveAssetUrl(VERSION_PATH);
    const separator = baseUrl.includes('?') ? '&' : '?';
    const bustUrl = `${baseUrl}${separator}t=${Date.now()}`;

    const response = await fetch(bustUrl, { cache: 'no-store' });
    if (!response.ok) {
      return { status: 'offline' };
    }

    const latest = parseVersionPayload(await response.json());
    if (!latest) {
      return { status: 'offline' };
    }

    if (!baseBuildId) {
      capturedBootBuildId = latest.buildId;
      return { status: 'up-to-date', buildId: latest.buildId };
    }

    if (latest.buildId === baseBuildId) {
      return { status: 'up-to-date', buildId: latest.buildId };
    }

    return {
      status: 'update-available',
      currentBuildId: baseBuildId,
      latestBuildId: latest.buildId,
    };
  } catch {
    return { status: 'offline' };
  }
}

/**
 * Flushes stale Service Workers and CacheStorage entries while strictly preserving
 * 100% of localStorage save progress (folded_back_save_v1), then reloads the page.
 */
export async function applyAppUpdatePreservingSaves(): Promise<void> {
  try {
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      const registrations = await navigator.serviceWorker.getRegistrations();
      await Promise.all(registrations.map((reg) => reg.unregister().catch(() => false)));
    }
  } catch {
    // Ignore SW unregister errors in non-SW environments
  }

  try {
    if (typeof window !== 'undefined' && 'caches' in window && window.caches) {
      const cacheKeys = await window.caches.keys();
      await Promise.all(cacheKeys.map((key) => window.caches.delete(key).catch(() => false)));
    }
  } catch {
    // Ignore CacheStorage errors
  }

  // Strictly DO NOT touch localStorage — folded_back_save_v1 stays 100% intact.
  if (typeof window !== 'undefined' && window.location) {
    window.location.reload();
  }
}
