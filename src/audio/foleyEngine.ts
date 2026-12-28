/**
 * Real Buffer Web Audio Foley Engine for THE GRAND MINIATURE.
 * Plays pre-recorded, loudness-normalized audio assets loaded from ./assets/audio/manifest.json
 * with round-robin variation, pitchRate scaling, polyphony capping (max 6), and master limiting.
 * Gracefully degrades to silence if an audio file is unavailable or browser audio is unsupported.
 */

import type {
  AudioEngine,
  AudioManifestEntry,
  FoleyCueId,
  FoleyPlayOptions,
} from '../contracts/audio';
import { resolveAssetUrl } from '../contracts/puzzle';

const MAX_CONCURRENT_VOICES = 6;
const DEFAULT_MANIFEST_PATH = './assets/audio/manifest.json';

const MICRO_VARIANCE_CUES = new Set<FoleyCueId>([
  'key_tap',
  'key_backspace',
  'pencil_tap',
  'pencil_stroke',
  'page_flip',
  'ui_click',
  'brass_wire_snap',
  'glass_lantern_chime',
  'ivory_tile_clack',
]);

const HERO_FOLEY_CUES = new Set<FoleyCueId>([
  'stamp_slam',
  'success_chime',
  'vault_unlock',
]);

const RAPID_DEBOUNCE_CUES = new Set<FoleyCueId>([
  'pencil_stroke',
  'pencil_tap',
  'brass_wire_snap',
]);
const RAPID_DEBOUNCE_MS = 40;

const FALLBACK_CUE_MAP: Partial<Record<FoleyCueId, { cue: FoleyCueId; pitchMult: number }>> = {
  vault_unlock: { cue: 'success_chime', pitchMult: 1.06 },
  brass_wire_snap: { cue: 'dot_snap', pitchMult: 1.06 },
  glass_lantern_chime: { cue: 'reveal_pop', pitchMult: 1.12 },
  ivory_tile_clack: { cue: 'key_tap', pitchMult: 0.94 },
};

interface ActiveVoice {
  source: AudioBufferSourceNode;
  gain: GainNode;
  priority: 'hero' | 'tactile';
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function getAudioContextCtor(): typeof AudioContext | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    AudioContext?: typeof AudioContext;
    webkitAudioContext?: typeof AudioContext;
  };
  return win.AudioContext ?? win.webkitAudioContext ?? null;
}

function normalizeManifest(raw: unknown): AudioManifestEntry[] {
  if (!raw || typeof raw !== 'object') return [];

  if (Array.isArray(raw)) {
    return raw.filter(isManifestEntry);
  }

  const record = raw as Record<string, unknown>;
  if (Array.isArray(record.cues)) {
    return record.cues.filter(isManifestEntry);
  }
  if (Array.isArray(record.entries)) {
    return record.entries.filter(isManifestEntry);
  }

  // Support map form: { page_flip: { variants: [...] } }
  const out: AudioManifestEntry[] = [];
  for (const [key, val] of Object.entries(record)) {
    if (val && typeof val === 'object' && Array.isArray((val as { variants?: unknown }).variants)) {
      const variants = ((val as { variants: unknown[] }).variants).filter(
        (v): v is string => typeof v === 'string',
      );
      if (variants.length > 0) {
        out.push({
          id: key as FoleyCueId,
          variants,
          targetLufs:
            typeof (val as { targetLufs?: unknown }).targetLufs === 'number'
              ? (val as { targetLufs: number }).targetLufs
              : -16,
        });
      }
    }
  }
  return out;
}

function isManifestEntry(value: unknown): value is AudioManifestEntry {
  if (!value || typeof value !== 'object') return false;
  const entry = value as Record<string, unknown>;
  return (
    typeof entry.id === 'string' &&
    Array.isArray(entry.variants) &&
    entry.variants.every((item) => typeof item === 'string')
  );
}

export class FoleyEngine implements AudioEngine {
  private readonly manifestUrl: string;
  private ctx: AudioContext | null = null;
  private limiter: DynamicsCompressorNode | null = null;
  private masterGain: GainNode | null = null;

  private muted = false;
  private masterVolume = 0.8;
  private manifestLoaded = false;
  private manifestPromise: Promise<void> | null = null;

  private readonly variantPaths = new Map<FoleyCueId, string[]>();
  private readonly decodedPools = new Map<FoleyCueId, AudioBuffer[]>();
  private readonly decodePromises = new Map<FoleyCueId, Promise<void>>();
  private readonly roundRobinIndex = new Map<FoleyCueId, number>();
  private readonly lastTriggerMs = new Map<FoleyCueId, number>();
  private readonly activeVoices: ActiveVoice[] = [];

  constructor(manifestPath = DEFAULT_MANIFEST_PATH, initialMuted = false) {
    this.manifestUrl = resolveAssetUrl(manifestPath);
    this.muted = initialMuted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public getMasterVolume(): number {
    return this.masterVolume;
  }

  public setMasterVolume(volume: number): void {
    const safe = Number.isFinite(volume) ? clamp(volume, 0, 1) : 0.8;
    this.masterVolume = safe;
    if (this.masterGain && this.ctx && !this.muted) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(this.masterVolume, now, 0.015);
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = Boolean(muted);
    if (this.masterGain && this.ctx) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.masterVolume, now, 0.015);
    }
    if (this.muted) {
      this.stopAllVoices();
    }
  }

  public unlock(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const stateStr = ctx.state as string;
    if (stateStr === 'suspended' || stateStr === 'interrupted') {
      void ctx.resume().catch(() => {
        // Ignored until next user gesture
      });
    }

    // Kick off manifest fetch & preload lazily on first gesture
    void this.ensureManifestLoaded().then(() => {
      this.warmCoreCues();
    });
  }

  public play(cue: FoleyCueId, options?: FoleyPlayOptions): void {
    if (this.muted) return;

    if (RAPID_DEBOUNCE_CUES.has(cue)) {
      const nowMs = Date.now();
      const prevMs = this.lastTriggerMs.get(cue) ?? 0;
      if (nowMs - prevMs < RAPID_DEBOUNCE_MS) return;
      this.lastTriggerMs.set(cue, nowMs);
    }

    const ctx = this.ensureContext();
    if (!ctx) return;

    const stateStr = ctx.state as string;
    if (stateStr === 'suspended' || stateStr === 'interrupted') {
      void ctx.resume().catch(() => {
        // Browser still waiting for trusted gesture
      });
    }

    if (!this.manifestLoaded) {
      void this.ensureManifestLoaded().then(() => {
        const resolved = this.resolveAvailableCue(cue);
        void this.ensureCueDecoded(resolved);
      });
      return;
    }

    const effectiveCue = this.resolveAvailableCue(cue);
    const fallbackSpec = effectiveCue !== cue ? FALLBACK_CUE_MAP[cue] : undefined;
    const effectiveOptions = fallbackSpec
      ? { ...options, pitchRate: options?.pitchRate ?? fallbackSpec.pitchMult }
      : options;

    const pool = this.decodedPools.get(effectiveCue);
    if (!pool || pool.length === 0) {
      void this.ensureCueDecoded(effectiveCue);
      return;
    }

    const nextIdx = (this.roundRobinIndex.get(effectiveCue) ?? -1) + 1;
    const chosenIdx = nextIdx % pool.length;
    this.roundRobinIndex.set(effectiveCue, chosenIdx);

    const buffer = pool[chosenIdx];
    if (!buffer) return;

    this.triggerBuffer(ctx, effectiveCue, buffer, effectiveOptions);
  }

  /** Gracefully map newly added Sprint 5/6 cues to existing decoded stems if not yet listed in manifest.json */
  private resolveAvailableCue(cue: FoleyCueId): FoleyCueId {
    if (this.variantPaths.has(cue)) return cue;
    const fallback = FALLBACK_CUE_MAP[cue];
    if (fallback && this.variantPaths.has(fallback.cue)) {
      return fallback.cue;
    }
    return cue;
  }

  private ensureContext(): AudioContext | null {
    if (this.ctx) return this.ctx;
    const AudioCtx = getAudioContextCtor();
    if (!AudioCtx) return null;

    try {
      const ctx = new AudioCtx();
      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -1;
      limiter.knee.value = 3;
      limiter.ratio.value = 12;
      limiter.attack.value = 0.002;
      limiter.release.value = 0.08;

      const masterGain = ctx.createGain();
      masterGain.gain.value = this.muted ? 0 : this.masterVolume;

      limiter.connect(masterGain);
      masterGain.connect(ctx.destination);

      this.ctx = ctx;
      this.limiter = limiter;
      this.masterGain = masterGain;
      return ctx;
    } catch {
      return null;
    }
  }

  private ensureManifestLoaded(): Promise<void> {
    if (this.manifestLoaded) return Promise.resolve();
    if (this.manifestPromise) return this.manifestPromise;

    this.manifestPromise = (async () => {
      try {
        if (typeof fetch !== 'function') return;
        const response = await fetch(this.manifestUrl, { cache: 'default' });
        if (!response.ok) return;

        const raw: unknown = await response.json();
        const entries = normalizeManifest(raw);
        for (const entry of entries) {
          if (entry.variants.length > 0) {
            this.variantPaths.set(entry.id, entry.variants);
          }
        }
        this.manifestLoaded = true;
      } catch {
        // Silent graceful fallback if manifest is not yet present
      } finally {
        this.manifestPromise = null;
      }
    })();

    return this.manifestPromise;
  }

  private warmCoreCues(): void {
    const core: FoleyCueId[] = [
      'page_flip',
      'key_tap',
      'key_backspace',
      'pencil_tap',
      'ui_click',
      'stamp_slam',
      'success_chime',
      'vault_unlock',
      'brass_wire_snap',
      'glass_lantern_chime',
      'ivory_tile_clack',
    ];
    for (const cue of core) {
      if (this.variantPaths.has(cue)) {
        void this.ensureCueDecoded(cue);
      }
    }
  }

  private ensureCueDecoded(cue: FoleyCueId): Promise<void> {
    const existing = this.decodePromises.get(cue);
    if (existing) return existing;

    const paths = this.variantPaths.get(cue);
    const ctx = this.ctx;
    if (!paths || paths.length === 0 || !ctx) {
      return Promise.resolve();
    }

    const job = (async () => {
      const buffers: AudioBuffer[] = [];

      for (const relPath of paths) {
        const buffer = await this.fetchAndDecodeVariant(ctx, relPath);
        if (buffer) {
          buffers.push(buffer);
        }
      }

      if (buffers.length > 0) {
        this.decodedPools.set(cue, buffers);
      } else {
        // Clear cached failed promise so transient offline blips recover automatically on next gesture
        this.decodePromises.delete(cue);
      }
    })();

    this.decodePromises.set(cue, job);
    return job;
  }

  private async fetchAndDecodeVariant(
    ctx: AudioContext,
    relPath: string,
  ): Promise<AudioBuffer | null> {
    const candidates = [relPath];
    // Safari fallback: if .ogg fails to decode, attempt sibling .mp3 automatically
    if (relPath.toLowerCase().endsWith('.ogg')) {
      candidates.push(relPath.slice(0, -4) + '.mp3');
    }

    for (const candidate of candidates) {
      try {
        const url = resolveAssetUrl(candidate);
        const res = await fetch(url, { cache: 'default' });
        if (!res.ok) continue;
        const arrayBuffer = await res.arrayBuffer();
        const decoded = await this.decodeAudioDataSafe(ctx, arrayBuffer);
        if (decoded) return decoded;
      } catch {
        // Try next candidate silently
      }
    }
    return null;
  }

  private decodeAudioDataSafe(
    ctx: AudioContext,
    raw: ArrayBuffer,
  ): Promise<AudioBuffer | null> {
    return new Promise((resolve) => {
      try {
        // Copy buffer so a rejected decode never detaches shared memory
        const copy = raw.slice(0);
        const maybePromise = ctx.decodeAudioData(
          copy,
          (decoded) => resolve(decoded),
          () => resolve(null),
        );
        if (maybePromise && typeof maybePromise.then === 'function') {
          maybePromise.then(resolve).catch(() => resolve(null));
        }
      } catch {
        resolve(null);
      }
    });
  }

  private triggerBuffer(
    ctx: AudioContext,
    cue: FoleyCueId,
    buffer: AudioBuffer,
    options?: FoleyPlayOptions,
  ): void {
    if (!this.limiter) return;

    // Enforce strict polyphony cap (6) while protecting hero climax voices (stamp_slam, success_chime, vault_unlock)
    while (this.activeVoices.length >= MAX_CONCURRENT_VOICES) {
      const tactileIdx = this.activeVoices.findIndex((v) => v.priority === 'tactile');
      const cullIdx = tactileIdx !== -1 ? tactileIdx : 0;
      const [oldest] = this.activeVoices.splice(cullIdx, 1);
      if (oldest) {
        try {
          oldest.source.stop();
          oldest.source.disconnect();
          oldest.gain.disconnect();
        } catch {
          // Already ended
        }
      }
    }

    try {
      const source = ctx.createBufferSource();
      source.buffer = buffer;

      const baseRate =
        typeof options?.pitchRate === 'number' && Number.isFinite(options.pitchRate)
          ? options.pitchRate
          : MICRO_VARIANCE_CUES.has(cue)
            ? 1 + (Math.random() - 0.5) * 0.04
            : 1;
      source.playbackRate.value = clamp(baseRate, 0.5, 2.5);

      const voiceGain = ctx.createGain();
      const vol =
        typeof options?.volume === 'number' && Number.isFinite(options.volume)
          ? clamp(options.volume, 0, 1)
          : 0.85;
      voiceGain.gain.value = vol;

      source.connect(voiceGain);
      voiceGain.connect(this.limiter);

      const voice: ActiveVoice = {
        source,
        gain: voiceGain,
        priority: HERO_FOLEY_CUES.has(cue) ? 'hero' : 'tactile',
      };
      this.activeVoices.push(voice);

      source.onended = () => {
        const idx = this.activeVoices.indexOf(voice);
        if (idx !== -1) {
          this.activeVoices.splice(idx, 1);
        }
        try {
          source.disconnect();
          voiceGain.disconnect();
        } catch {
          // Safe cleanup
        }
      };

      source.start(0);
    } catch {
      // Never throw during gameplay audio trigger
    }
  }

  private stopAllVoices(): void {
    while (this.activeVoices.length > 0) {
      const voice = this.activeVoices.pop();
      if (!voice) continue;
      try {
        voice.source.stop();
        voice.source.disconnect();
        voice.gain.disconnect();
      } catch {
        // Ignore stopped voice
      }
    }
  }
}

let sharedEngine: FoleyEngine | null = null;

export function getSharedFoleyEngine(initialMuted = false): FoleyEngine {
  if (!sharedEngine) {
    sharedEngine = new FoleyEngine(DEFAULT_MANIFEST_PATH, initialMuted);
  }
  return sharedEngine;
}
