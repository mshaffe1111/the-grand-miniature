/**
 * Canonical Audio & Tactile Foley Contract (Resolves Red-Team GX-06 & GX-07).
 * Strictly zero OscillatorNode synth bleeps; all cues play real normalized audio buffers
 * with runtime playbackRate pitch scaling for sequential cues (e.g. dot_snap).
 */

export type FoleyCueId =
  | 'page_flip'
  | 'key_tap'
  | 'key_backspace'
  | 'pencil_tap'
  | 'pencil_stroke'
  | 'dot_snap'
  | 'color_wash'
  | 'reveal_pop'
  | 'error_thud'
  | 'stamp_slam'
  | 'success_chime'
  | 'vault_unlock'
  | 'brass_wire_snap'
  | 'glass_lantern_chime'
  | 'ivory_tile_clack'
  | 'hint_rustle'
  | 'dog_ear_fold'
  | 'ui_click';

export interface FoleyPlayOptions {
  /** Pitch multiplier (e.g., 1.0 -> 1.5 across Dot-to-Dot pentatonic climbs) */
  pitchRate?: number;
  /** Volume scale 0.0 - 1.0 */
  volume?: number;
}

export interface AudioManifestEntry {
  id: FoleyCueId;
  /** Subpath-safe relative paths (./assets/audio/...) for round-robin variations */
  variants: string[];
  targetLufs: number;
}

export interface AudioEngine {
  unlock(): void;
  play(cue: FoleyCueId, options?: FoleyPlayOptions): void;
  isMuted(): boolean;
  setMuted(muted: boolean): void;
}
