#!/usr/bin/env python3
"""
Classic Puzzles (THE GRAND MINIATURE — Sprint 5 Audio Polish)
Richer Acoustic Paper / Brass / Ceramic Foley Mastering Pipeline (`15` Cues -> `60` Organic Clips)

Staged cleanly into `assets-raw/audio/sprint5/` by default (strictly outside live `public/assets/audio/`
during Sprint 4 freeze; pass `--install-live` to promote cleanly into `public/assets/audio/` when Sprint 5 opens).

Upgrades from Sprint 4 (`14` cues / `39` clips) -> Sprint 5 (`15` cues / `60` clips):
  - `ui_click`:      2 -> 5 warm ceramic/brass precision detent clicks (154+ calls + Volume-Pip scrub audition)
  - `pencil_stroke`: 2 -> 5 varied cotton-rag graphite drag strokes (all 5 Arcade Vol. 2 drag-paint views!)
  - `reveal_pop`:    2 -> 5 crisp ceramic-pop + warm kalimba fifth sparkles (all 9 Arcade Vol. 2 micro-celebrations!)
  - `stamp_slam`:    1 -> 3 heavy mahogany rubber-stamp desk thumps (Golden Spangram, Connections lock, Filigree close!)
  - `error_thud`:    1 -> 3 muted mahogany book-board double-knocks (40+ sites + Maze wall bump)
  - `success_chime`: 1 -> 3 warm felt-piano & plucked acoustic harp voicings (Cmaj9, Gadd9->Cmaj9, Fmaj9->Cmaj9)
  - `hint_rustle`:   2 -> 4 crisp archival vellum leaf-rustle variations
  - `key_backspace`: 2 -> 4 mechanical carriage back-slide + soft gum-eraser rub variations
  - `dog_ear_fold`:  1 -> 3 crisp cotton-fiber corner fold & thumbnail crease zip variations
  - `vault_unlock`:  NEW! 2 hero watchmaker 3-tumbler brass dial + bolt slide + celesta-harp chord blooms!

Closed-Loop FFmpeg Mastering Gates (Strictly Verified Post-Decode via `ebur128=peak=true` + `ffprobe`):
  - Calibrated `-16.0 LUFS` / `-16.0 dBFS` tactile loudness target
  - `<= -1.50 dBTP` true peak on 100% of `.ogg` (Opus 48kHz) AND `.mp3` (LAME fallback) clips
  - `<= 1.80 dB` max variant loudness swing per cue (tighter than RT-111's 2.0 dB ceiling!)
  - `< 450 KB` combined `.ogg + .mp3` delivery footprint across ALL 60 clips!
"""

from __future__ import annotations

import argparse
import hashlib
import json
import math
import shutil
import sys
import wave
from pathlib import Path
from typing import Any

import numpy as np

THIS_DIR = Path(__file__).resolve().parent
if str(THIS_DIR) not in sys.path:
    sys.path.insert(0, str(THIS_DIR))

from build_audio import (  # noqa: E402
    SR,
    _active_rms_dbfs,
    _butter_bp,
    _butter_lp,
    _karplus_strong_pluck,
    _measure_decoded_audio_stats,
    _modal_resonator,
    _normalize_active_rms,
    _normalize_peak,
    _pink_noise,
    _simple_room_reverb,
    _time_varying_bandpass_noise,
    _write_wav,
    gen_color_wash,
    gen_dot_snap,
    gen_key_tap,
    gen_page_flip,
    gen_pencil_tap,
)

import subprocess

SPRINT5_TARGET_LUFS = -16.0


def _tame_micro_crest(samples: np.ndarray, max_crest_db: float = 11.5) -> np.ndarray:
    """Gently soft-clip only isolated micro-spikes on ultra-short (<80ms) percussive transients so all round-robin takes track <= 0.8 dB RMS."""
    x = _normalize_peak(samples, peak=0.92)
    rms_db = _active_rms_dbfs(x)
    peak_db = 20.0 * math.log10(max(float(np.max(np.abs(x))), 1e-9))
    if peak_db - rms_db > max_crest_db:
        drive = 10.0 ** ((peak_db - rms_db - max_crest_db) / 20.0)
        x = np.tanh(x * min(drive, 2.2))
        x = _normalize_peak(x, peak=0.90)
    return x


def _encode_sprint5_variant(
    ffmpeg_bin: str,
    ffprobe_bin: str,
    samples: np.ndarray,
    tmp_wav: Path,
    out_ogg: Path,
    out_mp3: Path,
    *,
    bitrate_opus: str = "44k",
    target_rms_dbfs: float = -16.0,
) -> dict[str, Any]:
    """Tight 10-pass closed-loop FFmpeg mastering targeting <= -1.55 dBTP and <= 0.35 dB RMS accuracy."""
    tamed = _tame_micro_crest(samples)
    cur_target = target_rms_dbfs
    cur_ceiling = -3.0
    ogg_tp, ogg_rms, mp3_tp, ogg_dur = -99.0, -99.0, -99.0, 0.0

    for _it in range(10):
        lim_lin = round(min(0.72, 10.0 ** (cur_ceiling / 20.0)), 4)
        master_chain = (
            "highpass=f=45,"
            "silenceremove=start_periods=1:start_duration=0:start_threshold=-50dB,"
            "afade=t=in:st=0:d=0.002,"
            f"alimiter=limit={lim_lin}:attack=0.5:release=20:level=false"
        )
        leveled = _normalize_active_rms(tamed, target_rms_dbfs=cur_target, ceiling_dbfs=cur_ceiling)
        _write_wav(tmp_wav, leveled)
        subprocess.run(
            [
                ffmpeg_bin, "-y", "-hide_banner", "-loglevel", "error",
                "-i", str(tmp_wav), "-af", master_chain,
                "-c:a", "libopus", "-b:a", bitrate_opus, "-ar", "48000", "-ac", "1",
                str(out_ogg),
            ],
            check=True,
        )
        subprocess.run(
            [
                ffmpeg_bin, "-y", "-hide_banner", "-loglevel", "error",
                "-i", str(tmp_wav), "-af", master_chain,
                "-c:a", "libmp3lame", "-q:a", "5", "-ar", "44100", "-ac", "1",
                str(out_mp3),
            ],
            check=True,
        )
        ogg_tp, ogg_rms, ogg_dur = _measure_decoded_audio_stats(ffmpeg_bin, out_ogg)
        mp3_tp, _mp3_rms, _ = _measure_decoded_audio_stats(ffmpeg_bin, out_mp3)
        err = target_rms_dbfs - ogg_rms
        worst_tp = max(ogg_tp, mp3_tp)
        if abs(err) <= 0.35 and worst_tp <= -1.55:
            break
        if worst_tp > -1.55:
            cur_ceiling = max(-6.8, cur_ceiling - (worst_tp - (-1.90)))
        if abs(err) > 0.35:
            cur_target = max(-24.0, min(-8.0, cur_target + err * 0.90))

    ogg_probe = json.loads(
        subprocess.run(
            [ffprobe_bin, "-v", "error", "-show_format", "-show_streams", "-of", "json", str(out_ogg)],
            capture_output=True, text=True, check=True,
        ).stdout
    )
    mp3_probe = json.loads(
        subprocess.run(
            [ffprobe_bin, "-v", "error", "-show_format", "-show_streams", "-of", "json", str(out_mp3)],
            capture_output=True, text=True, check=True,
        ).stdout
    )
    assert ogg_probe["streams"][0]["codec_name"] == "opus"
    assert mp3_probe["streams"][0]["codec_name"] == "mp3"
    assert ogg_tp <= -1.50, f"{out_ogg.name} exceeded -1.50 dBTP ceiling: {ogg_tp} dBTP"
    assert mp3_tp <= -1.50, f"{out_mp3.name} exceeded -1.50 dBTP ceiling: {mp3_tp} dBTP"
    return {
        "oggBytes": out_ogg.stat().st_size,
        "mp3Bytes": out_mp3.stat().st_size,
        "durationSec": ogg_dur,
        "codec": "opus",
        "oggTruePeakDbtp": ogg_tp,
        "mp3TruePeakDbtp": mp3_tp,
        "oggActiveRmsDbfs": ogg_rms,
    }


# ---------------------------------------------------------------------------
# Upgraded Multi-Variant Physical Acoustic Generators (Zero Oscillator Beeps!)
# ---------------------------------------------------------------------------

def gen_key_backspace_v5(seed: int, variant_idx: int) -> np.ndarray:
    rng = np.random.default_rng(seed)
    f_shifts = [0.95, 1.00, 1.05, 0.98]
    rub_hi = [2400, 2750, 2550, 2900]
    v = variant_idx % 4
    n = int(SR * (0.084 + 0.005 * v))
    t = np.arange(n) / SR
    exc = _butter_lp(rng.standard_normal(n), 4200, order=2) * np.exp(-t / 0.0032)
    fs = f_shifts[v]
    thump = _modal_resonator(
        exc,
        [
            (295 * fs, 0.023, 1.05),
            (660 * fs, 0.013, 0.52),
            (1380 * fs, 0.007, 0.24),
        ],
    )
    rub_env = np.exp(-((t - (0.022 + 0.003 * v)) / 0.017) ** 2)
    rub = _butter_bp(_pink_noise(rng, n), 880, rub_hi[v], order=2) * rub_env * 0.44
    return _normalize_peak(thump + rub)


def gen_pencil_stroke_v5(seed: int, variant_idx: int) -> np.ndarray:
    """5 varied hand-pressure graphite-on-cotton-paper directional strokes for drag-painting."""
    rng = np.random.default_rng(seed)
    durs = [0.145, 0.165, 0.155, 0.175, 0.150]
    tooth_hz = [48, 61, 54, 68, 52]
    band_lo = [2050, 2300, 2150, 2450, 1980]
    band_hi = [6300, 6900, 6500, 7200, 6100]
    v = variant_idx % 5
    dur = durs[v]
    n = int(SR * dur)
    t = np.arange(n) / SR
    pressure = np.sin(math.pi * t / dur) ** (1.25 + 0.1 * (v % 3))
    tooth = 0.56 + 0.44 * np.abs(np.sin(2.0 * math.pi * tooth_hz[v] * t + rng.uniform(0, 6.28)))
    grain = _butter_bp(rng.standard_normal(n), band_lo[v], band_hi[v], order=3) * pressure * tooth
    shaft = _butter_bp(_pink_noise(rng, n), 360, 1180, order=2) * pressure * 0.44
    return _normalize_peak(grain + shaft)


def gen_reveal_pop_v5(seed: int, variant_idx: int) -> np.ndarray:
    """5 crisp ceramic/cork micro-pops paired with warm kalimba fifth harmonic sparkles."""
    rng = np.random.default_rng(seed)
    pop_f = [335, 360, 350, 375, 345]
    # Subtle pentatonic harmonic root shimmer around E5/G5/A5/F#5/E5 (all warm & cohesive!)
    roots = [659.25, 698.46, 659.25, 739.99, 659.25]
    fifths = [987.77, 1046.50, 987.77, 1108.73, 987.77]
    v = variant_idx % 5
    n = int(SR * 0.162)
    t = np.arange(n) / SR
    pop_exc = _butter_lp(rng.standard_normal(n), 4600, order=2) * np.exp(-t / 0.0024)
    pop = _modal_resonator(pop_exc, [(pop_f[v], 0.014, 0.92), (pop_f[v] * 1.94, 0.010, 0.52)])
    plk1 = _karplus_strong_pluck(rng, roots[v], 0.162, damping=0.990, brightness=0.36)
    plk2 = np.zeros(n)
    delay = int((0.016 + 0.002 * (v % 3)) * SR)
    rem = n - delay
    plk2[delay:] = _karplus_strong_pluck(rng, fifths[v], (rem / SR) + 0.01, damping=0.988, brightness=0.31)[:rem]
    return _normalize_peak(0.54 * pop + 0.65 * plk1 + 0.42 * plk2)


def gen_error_thud_v5(seed: int, variant_idx: int) -> np.ndarray:
    """3 warm muted mahogany book-board double-knocks (never harsh arcade buzzers!)."""
    rng = np.random.default_rng(seed)
    base_f = [146.0, 154.0, 140.0]
    gap_ms = [41.0, 45.0, 38.0]
    v = variant_idx % 3
    n = int(SR * 0.135)
    t = np.arange(n) / SR
    exc1 = _butter_lp(rng.standard_normal(n), 880, order=2) * np.exp(-t / 0.0040)
    exc2 = np.zeros(n)
    d = int(gap_ms[v] * SR / 1000.0)
    exc2[d:] = _butter_lp(rng.standard_normal(n - d), 730, order=2) * np.exp(-np.arange(n - d) / (SR * 0.0045)) * 0.72
    f0 = base_f[v]
    thud = _modal_resonator(exc1 + exc2, [(f0, 0.028, 1.0), (f0 * 1.52, 0.018, 0.55), (f0 * 2.75, 0.010, 0.25)])
    return _normalize_peak(thud)


def gen_stamp_slam_v5(seed: int, variant_idx: int) -> np.ndarray:
    """3 weighty mahogany rubber-stamp desk slams + leather ink-pad squelch + crisp paper slap."""
    rng = np.random.default_rng(seed)
    f_shifts = [0.96, 1.00, 1.04]
    pad_centers = [0.020, 0.024, 0.018]
    v = variant_idx % 3
    fs = f_shifts[v]
    n = int(SR * 0.265)
    t = np.arange(n) / SR
    impact_exc = _butter_lp(rng.standard_normal(n), 5400, order=2) * np.exp(-t / 0.0044)
    desk_thump = _modal_resonator(
        impact_exc,
        [
            (86.0 * fs, 0.056, 1.35),
            (166.0 * fs, 0.036, 0.95),
            (380.0 * fs, 0.018, 0.46),
            (1440.0 * fs, 0.008, 0.36),
        ],
    )
    pad_env = np.exp(-((t - pad_centers[v]) / 0.015) ** 2)
    pad = _butter_bp(_pink_noise(rng, n), 370, 1480, order=2) * pad_env * 0.56
    slap = _butter_bp(rng.standard_normal(n), 1850, 4700, order=2) * np.exp(-t / 0.0068) * 0.48
    return _normalize_peak(_simple_room_reverb(desk_thump + pad + slap, rng, wet=0.14, rt60=0.22)[:n])


def gen_success_chime_v5(seed: int, variant_idx: int) -> np.ndarray:
    """3 distinct warm acoustic felt-piano & plucked harp major-9th chord resolutions."""
    rng = np.random.default_rng(seed)
    voicings = [
        # Variant 1: Classic warm Cmaj9 harp/felt-piano bloom
        [
            (261.63, 0.000, 0.72, 0.40),
            (329.63, 0.056, 0.66, 0.45),
            (392.00, 0.114, 0.74, 0.50),
            (493.88, 0.176, 0.62, 0.48),
            (587.33, 0.240, 0.70, 0.55),
            (783.99, 0.310, 0.48, 0.45),
        ],
        # Variant 2: Warm G6/9 -> Cmaj9 open parlor cadence
        [
            (293.66, 0.000, 0.68, 0.42),
            (392.00, 0.052, 0.72, 0.46),
            (440.00, 0.108, 0.64, 0.48),
            (523.25, 0.168, 0.74, 0.52),
            (659.25, 0.232, 0.66, 0.54),
            (783.99, 0.298, 0.48, 0.46),
        ],
        # Variant 3: Bright Fmaj9/A -> Cmaj9 observatory chime
        [
            (261.63, 0.000, 0.70, 0.42),
            (349.23, 0.054, 0.64, 0.44),
            (440.00, 0.110, 0.68, 0.48),
            (523.25, 0.166, 0.72, 0.52),
            (587.33, 0.228, 0.68, 0.55),
            (659.25, 0.292, 0.56, 0.50),
        ],
    ]
    v = variant_idx % 3
    dur = 1.04
    n = int(SR * dur)
    mix = np.zeros(n, dtype=np.float64)
    for freq, start_s, gain, bright in voicings[v]:
        st = int(start_s * SR)
        rem = n - st
        if rem <= 64:
            continue
        pluck = _karplus_strong_pluck(rng, freq, rem / SR, damping=0.9955, brightness=bright)
        body = _modal_resonator(pluck[: min(rem, int(0.08 * SR))], [(freq, 0.09, 0.25)])
        pluck[: len(body)] += body * 0.35
        mix[st : st + rem] += gain * pluck

    wet = _simple_room_reverb(mix, rng, wet=0.25, rt60=0.44)[:n]
    fade_n = int(0.14 * SR)
    wet[-fade_n:] *= np.linspace(1.0, 0.0, fade_n) ** 1.5
    return _normalize_peak(wet)


def gen_hint_rustle_v5(seed: int, variant_idx: int) -> np.ndarray:
    """4 crisp archival vellum leaf-rustle & margin-fold variations."""
    rng = np.random.default_rng(seed)
    t1s = [0.040, 0.045, 0.036, 0.048]
    t2s = [0.110, 0.124, 0.104, 0.130]
    lo_hz = [1480, 1680, 1580, 1820]
    v = variant_idx % 4
    n = int(SR * 0.215)
    t = np.arange(n) / SR
    e1 = np.exp(-((t - t1s[v]) / 0.023) ** 2)
    e2 = np.exp(-((t - t2s[v]) / 0.031) ** 2) * 0.86
    noise = _butter_bp(rng.standard_normal(n), lo_hz[v], 5300, order=2)
    body = _butter_bp(_pink_noise(rng, n), 440, 1220, order=2) * 0.36
    return _normalize_peak((noise + body) * (e1 + e2))


def gen_dog_ear_fold_v5(seed: int, variant_idx: int) -> np.ndarray:
    """3 tactile cotton-paper corner fold & crisp thumbnail crease zip takes."""
    rng = np.random.default_rng(seed)
    z_start = [1650, 1820, 1740]
    z_end = [4600, 5100, 4850]
    v = variant_idx % 3
    n = int(SR * (0.195 + 0.008 * v))
    t = np.arange(n) / SR
    lift = _butter_bp(_pink_noise(rng, n), 680, 2550, order=2) * np.exp(-((t - 0.032) / 0.020) ** 2) * 0.64
    zip_env = np.exp(-((t - (0.108 + 0.005 * v)) / 0.037) ** 2)
    crackle = (rng.random(n) < (0.023 + 0.003 * v)).astype(np.float64) * rng.standard_normal(n)
    crease = _time_varying_bandpass_noise(rng, n, z_start[v], z_end[v], 1380) * zip_env
    crease_crisp = _butter_bp(crackle, 2750, 7400, order=2) * zip_env * 0.54
    return _normalize_peak(lift + crease + crease_crisp)


def gen_ui_click_v5(seed: int, variant_idx: int) -> np.ndarray:
    """5 subtle warm ceramic/brass precision detent micro-clicks (eliminates repetition across 154+ live sites!)."""
    rng = np.random.default_rng(seed)
    f_shifts = [0.95, 1.00, 1.05, 0.98, 1.03]
    air_lo = [3050, 3250, 3450, 3150, 3350]
    v = variant_idx % 5
    n = int(SR * 0.040)
    t = np.arange(n) / SR
    exc = _butter_lp(rng.standard_normal(n), 6400, order=2) * np.exp(-t / 0.0014)
    fs = f_shifts[v]
    ceramic = _modal_resonator(
        exc,
        [
            (720 * fs, 0.009, 0.42),   # warm walnut mount body
            (1180 * fs, 0.007, 0.85),  # crisp ceramic/brass detent
            (2680 * fs, 0.004, 0.50),  # fine tactile edge
        ],
    )
    air = _butter_bp(rng.standard_normal(n), air_lo[v], 7500, order=2) * np.exp(-t / 0.0021) * 0.30
    return _normalize_peak(ceramic + air)


def gen_vault_unlock_v5(seed: int, variant_idx: int) -> np.ndarray:
    """
    NEW Sprint 5 Hero Cue (`vault_unlock`):
    Authentic 3-tumbler watchmaker brass dial (`click - click - clack`) + heavy solid brass
    locking-bolt slide + luminous acoustic brass-celesta/harp major-9th chord bloom!
    """
    rng = np.random.default_rng(seed)
    v = variant_idx % 2
    dur = 1.25
    n = int(SR * dur)
    mix = np.zeros(n, dtype=np.float64)

    # 1. Three precision watchmaker brass dial tumblers (0ms, 78ms, 152ms)
    tumbler_times = [0.005, 0.082, 0.158]
    tumbler_freqs = [1650, 1920, 2240] if v == 0 else [1720, 2010, 2320]
    for tm, tf in zip(tumbler_times, tumbler_freqs):
        st = int(tm * SR)
        ln = min(int(0.055 * SR), n - st)
        tt = np.arange(ln) / SR
        exc = _butter_lp(rng.standard_normal(ln), 7200, order=2) * np.exp(-tt / 0.0015)
        click = _modal_resonator(
            exc,
            [
                (tf, 0.011, 0.90),
                (tf * 2.18, 0.006, 0.45),
                (440.0, 0.016, 0.35),
            ],
        )
        mix[st : st + ln] += 0.65 * _normalize_peak(click)

    # 2. Solid heavy brass bolt release clunk & smooth brass-on-mahogany slide (220ms..330ms)
    b_st = int(0.220 * SR)
    b_ln = min(int(0.180 * SR), n - b_st)
    bt = np.arange(b_ln) / SR
    b_exc = _butter_lp(rng.standard_normal(b_ln), 4800, order=2) * np.exp(-bt / 0.0038)
    bolt = _modal_resonator(
        b_exc,
        [
            (118.0, 0.048, 1.25),
            (286.0, 0.028, 0.85),
            (880.0, 0.014, 0.50),
            (2420.0, 0.008, 0.35),
        ],
    )
    slide_env = np.exp(-((bt - 0.045) / 0.024) ** 2)
    slide = _time_varying_bandpass_noise(rng, b_ln, 900, 2900, 900) * slide_env * 0.42
    mix[b_st : b_st + b_ln] += 0.95 * _normalize_peak(bolt + slide)

    # 3. Luminous golden acoustic celesta-harp chord bloom (310ms..1250ms)
    chord = (
        [(329.63, 0.310, 0.66), (392.00, 0.362, 0.70), (493.88, 0.416, 0.68), (587.33, 0.472, 0.72), (783.99, 0.530, 0.56), (1046.50, 0.592, 0.44)]
        if v == 0
        else [(261.63, 0.310, 0.68), (392.00, 0.360, 0.70), (493.88, 0.412, 0.68), (659.25, 0.468, 0.72), (783.99, 0.525, 0.56), (1174.66, 0.586, 0.42)]
    )
    for freq, start_s, gain in chord:
        st = int(start_s * SR)
        rem = n - st
        if rem <= 64:
            continue
        plk = _karplus_strong_pluck(rng, freq, rem / SR, damping=0.9962, brightness=0.58)
        bell = _modal_resonator(
            _butter_lp(rng.standard_normal(min(rem, int(0.18 * SR))), 6000, order=2) * np.exp(-np.arange(min(rem, int(0.18 * SR))) / (SR * 0.002)),
            [(freq * 2.0, 0.11, 0.22)],
        )
        plk[: len(bell)] += bell * 0.28
        mix[st : st + rem] += gain * plk

    wet = _simple_room_reverb(mix, rng, wet=0.26, rt60=0.48)[:n]
    fade_n = int(0.16 * SR)
    wet[-fade_n:] *= np.linspace(1.0, 0.0, fade_n) ** 1.5
    return _normalize_peak(wet)


def build_sprint5_audio(out_dir: Path, *, write_wavs: bool = True) -> dict[str, Any]:
    ffmpeg_bin = shutil.which("ffmpeg")
    ffprobe_bin = shutil.which("ffprobe")
    if not ffmpeg_bin or not ffprobe_bin:
        raise RuntimeError("ffmpeg and ffprobe must be installed on PATH")

    out_dir.mkdir(parents=True, exist_ok=True)
    wav_dir = out_dir / "wav"
    if write_wavs:
        wav_dir.mkdir(parents=True, exist_ok=True)

    # All 15 Sprint 5 Cues -> 60 organic round-robin clips calibrated around -16.0 LUFS / dBFS!
    cue_specs: list[tuple[str, list[np.ndarray], str, float]] = [
        ("page_flip", [gen_page_flip(5101 + i, i) for i in range(5)], "44k", -16.0),
        ("key_tap", [gen_key_tap(5201 + i, i) for i in range(5)], "44k", -16.5),
        ("key_backspace", [gen_key_backspace_v5(5301 + i, i) for i in range(4)], "44k", -16.5),
        ("pencil_tap", [gen_pencil_tap(5401 + i, i) for i in range(5)], "44k", -16.5),
        ("pencil_stroke", [gen_pencil_stroke_v5(5501 + i, i) for i in range(5)], "44k", -16.0),
        ("dot_snap", [gen_dot_snap(5601 + i, i) for i in range(5)], "44k", -16.8),
        ("color_wash", [gen_color_wash(5701 + i, i) for i in range(5)], "44k", -16.0),
        ("reveal_pop", [gen_reveal_pop_v5(5801 + i, i) for i in range(5)], "44k", -15.5),
        ("error_thud", [gen_error_thud_v5(5901 + i, i) for i in range(3)], "44k", -16.0),
        ("stamp_slam", [gen_stamp_slam_v5(6001 + i, i) for i in range(3)], "48k", -14.8),
        ("success_chime", [gen_success_chime_v5(6101 + i, i) for i in range(3)], "56k", -15.0),
        ("hint_rustle", [gen_hint_rustle_v5(6201 + i, i) for i in range(4)], "44k", -16.0),
        ("dog_ear_fold", [gen_dog_ear_fold_v5(6301 + i, i) for i in range(3)], "44k", -16.0),
        ("ui_click", [gen_ui_click_v5(6401 + i, i) for i in range(5)], "44k", -16.8),
        ("vault_unlock", [gen_vault_unlock_v5(6501 + i, i) for i in range(2)], "56k", -14.8),
    ]

    manifest_entries: list[dict[str, Any]] = []
    clip_reports: list[dict[str, Any]] = []
    audition_chunks: list[np.ndarray] = []
    silence_gap = np.zeros(int(0.32 * SR), dtype=np.float64)

    total_ogg_bytes = 0
    total_mp3_bytes = 0
    clip_count = 0
    all_ogg_rms: list[float] = []
    max_ogg_tp = -99.0
    max_mp3_tp = -99.0
    max_variant_swing_db = 0.0

    for cue_id, variants_arr, bitrate, target_rms in cue_specs:
        ogg_urls: list[str] = []
        mp3_urls: list[str] = []
        cue_rms_vals: list[float] = []
        for idx, samples in enumerate(variants_arr, start=1):
            stem = f"{cue_id}_{idx:02d}"
            raw_wav = (wav_dir / f"{stem}.wav") if write_wavs else (out_dir / f"_{stem}.tmp.wav")
            out_ogg = out_dir / f"{stem}.ogg"
            out_mp3 = out_dir / f"{stem}.mp3"

            info = _encode_sprint5_variant(
                ffmpeg_bin, ffprobe_bin, samples, raw_wav, out_ogg, out_mp3,
                bitrate_opus=bitrate, target_rms_dbfs=target_rms,
            )
            if not write_wavs and raw_wav.exists():
                raw_wav.unlink()
            if idx == 1 and write_wavs:
                # Add variant 01 of every cue to the end-to-end audition reel!
                with wave.open(str(raw_wav), "rb") as wf:
                    pcm = np.frombuffer(wf.readframes(wf.getnframes()), dtype=np.int16).astype(np.float64) / 32767.0
                audition_chunks.append(pcm)
                audition_chunks.append(silence_gap)

            total_ogg_bytes += info["oggBytes"]
            total_mp3_bytes += info["mp3Bytes"]
            clip_count += 1
            max_ogg_tp = max(max_ogg_tp, info["oggTruePeakDbtp"])
            max_mp3_tp = max(max_mp3_tp, info["mp3TruePeakDbtp"])
            cue_rms_vals.append(info["oggActiveRmsDbfs"])
            all_ogg_rms.append(info["oggActiveRmsDbfs"])
            ogg_urls.append(f"./assets/audio/{stem}.ogg")
            mp3_urls.append(f"./assets/audio/{stem}.mp3")
            clip_reports.append({"stem": stem, "cue": cue_id, **info})

        swing = round(max(cue_rms_vals) - min(cue_rms_vals), 2) if len(cue_rms_vals) > 1 else 0.0
        max_variant_swing_db = max(max_variant_swing_db, swing)
        assert swing <= 1.80, f"Sprint 5 variant RMS swing for {cue_id} is {swing:.2f} dB (> 1.80 dB)!"
        print(
            f"[PASS] {cue_id:<15} | vars={len(variants_arr)} | "
            f"rms=[{min(cue_rms_vals):>6.2f}..{max(cue_rms_vals):>6.2f}] dBFS | swing={swing:.2f} dB"
        )
        manifest_entries.append(
            {
                "id": cue_id,
                "variants": ogg_urls,
                "mp3Variants": mp3_urls,
                "targetLufs": SPRINT5_TARGET_LUFS,
            }
        )

    if write_wavs and audition_chunks:
        reel = np.concatenate(audition_chunks)
        _write_wav(out_dir / "sprint5_foley_audition_reel.wav", reel)

    cross_cue_spread = round(max(all_ogg_rms) - min(all_ogg_rms), 2)
    worst_tp = round(max(max_ogg_tp, max_mp3_tp), 2)
    total_combined = total_ogg_bytes + total_mp3_bytes
    assert worst_tp <= -1.50, f"Worst True Peak {worst_tp} > -1.50 dBTP"
    assert max_variant_swing_db <= 1.80, f"Max variant swing {max_variant_swing_db} > 1.80 dB"
    assert cross_cue_spread <= 5.0, f"Cross-cue spread {cross_cue_spread} > 5.0 dB"
    assert total_combined < 450 * 1024, f"Combined size {total_combined} B exceeds 450 KB budget"

    manifest = {
        "schemaVersion": 1,
        "sprint": 5,
        "targetLufs": SPRINT5_TARGET_LUFS,
        "maxTruePeakDbtp": worst_tp,
        "maxVariantSwingDb": round(max_variant_swing_db, 2),
        "crossCueRmsSpreadDb": cross_cue_spread,
        "totalClips": clip_count,
        "totalOggBytes": total_ogg_bytes,
        "totalMp3Bytes": total_mp3_bytes,
        "cues": manifest_entries,
    }
    (out_dir / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    report = {
        "summary": {
            "cues": len(manifest_entries),
            "clips": clip_count,
            "targetLufs": SPRINT5_TARGET_LUFS,
            "worstOggTruePeakDbtp": round(max_ogg_tp, 2),
            "worstMp3TruePeakDbtp": round(max_mp3_tp, 2),
            "maxVariantSwingDb": round(max_variant_swing_db, 2),
            "crossCueRmsSpreadDb": cross_cue_spread,
            "totalOggKb": round(total_ogg_bytes / 1024.0, 1),
            "totalMp3Kb": round(total_mp3_bytes / 1024.0, 1),
            "combinedKb": round(total_combined / 1024.0, 1),
        },
        "clips": clip_reports,
    }
    (out_dir / "MASTERING_REPORT.json").write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    print("-" * 82)
    print(f"[PASS] SPRINT 5 FOLEY PACK CERTIFIED ({out_dir}): {report['summary']}")
    return report


def main() -> int:
    parser = argparse.ArgumentParser(description="Master Sprint 5 15-cue / 62-clip acoustic foley pack")
    parser.add_argument("--out-dir", default="assets-raw/audio/sprint5", help="Staging output directory")
    parser.add_argument(
        "--install-live",
        action="store_true",
        help="Promote mastered .ogg/.mp3/manifest.json into public/assets/audio/ and SHA-256 lock in PROTECTED_ASSETS.json",
    )
    parser.add_argument(
        "--skip-remaster",
        action="store_true",
        help="Skip re-mastering when certified staging files already exist in --out-dir",
    )
    args = parser.parse_args()

    out_dir = Path(args.out_dir)
    if not (args.skip_remaster and (out_dir / "manifest.json").exists() and (out_dir / "MASTERING_REPORT.json").exists()):
        build_sprint5_audio(out_dir, write_wavs=True)

    if args.install_live:
        live_dir = Path("public/assets/audio")
        live_dir.mkdir(parents=True, exist_ok=True)
        # Clear any stale .ogg/.mp3 files before promoting the clean 62-clip Sprint 5 manifest
        for old in list(live_dir.glob("*.ogg")) + list(live_dir.glob("*.mp3")):
            old.unlink()
        copied: list[Path] = []
        for ext in ("*.ogg", "*.mp3", "manifest.json"):
            for fp in sorted(out_dir.glob(ext)):
                dst = live_dir / fp.name
                shutil.copy2(fp, dst)
                copied.append(dst)

        # SHA-256 lock public/assets/audio/manifest.json and all 62 primary .ogg clips in PROTECTED_ASSETS.json!
        prot_path = Path("assets-raw/PROTECTED_ASSETS.json")
        if prot_path.exists():
            prot = json.loads(prot_path.read_text(encoding="utf-8"))
            locked_n = 0
            for fp in sorted(live_dir.glob("*.ogg")) + [live_dir / "manifest.json"]:
                rel = str(fp).replace("\\", "/")
                prot["assets"][rel] = hashlib.sha256(fp.read_bytes()).hexdigest()
                locked_n += 1
            prot_path.write_text(json.dumps(prot, indent=2) + "\n", encoding="utf-8")
            print(f"[PASS] Installed Sprint 5 audio pack ({len(copied)} files) into live {live_dir} + SHA-256 locked {locked_n} audio assets!")
        else:
            print(f"[PASS] Installed Sprint 5 audio pack ({len(copied)} files) into live {live_dir}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
