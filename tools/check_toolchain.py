#!/usr/bin/env python3
"""
Classic Puzzles — Live Toolchain Smoke Verifier
Verifies Python 3.12 scientific/vision/solver/audio libraries and FFmpeg/FFprobe
with real synthetic functional operations matching our production pipeline.

Exit code 0 = all checks passed; non-zero = one or more checks failed.
"""

from __future__ import annotations

import argparse
import importlib.metadata as importlib_metadata
import io
import json
import math
import os
import shutil
import subprocess
import sys
import tempfile
import time
import wave
from dataclasses import asdict, dataclass
from pathlib import Path
from typing import Callable


@dataclass
class CheckResult:
    name: str
    status: str  # "PASS" | "FAIL"
    version: str
    elapsed_ms: float
    details: str


def _pkg_version(dist_name: str) -> str:
    try:
        return importlib_metadata.version(dist_name)
    except importlib_metadata.PackageNotFoundError:
        return "unknown"


def check_pillow() -> tuple[str, str]:
    from PIL import Image, ImageDraw

    version = _pkg_version("pillow")
    # Synthetic 128x128 RGBA stamp: opaque colored disc centered on fully transparent border
    img = Image.new("RGBA", (128, 128), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    draw.ellipse((24, 24, 104, 104), fill=(196, 78, 52, 255))

    # Encode/decode roundtrip via lossless PNG
    buf = io.BytesIO()
    img.save(buf, format="PNG", optimize=True)
    png_bytes = buf.tell()
    buf.seek(0)
    decoded = Image.open(buf).convert("RGBA")

    # Alpha-halo perimeter audit: all 4 borders must have alpha == 0
    w, h = decoded.size
    border_alphas = []
    for x in range(w):
        border_alphas.append(decoded.getpixel((x, 0))[3])
        border_alphas.append(decoded.getpixel((x, h - 1))[3])
    for y in range(h):
        border_alphas.append(decoded.getpixel((0, y))[3])
        border_alphas.append(decoded.getpixel((w - 1, y))[3])
    max_border_alpha = max(border_alphas)
    center_alpha = decoded.getpixel((64, 64))[3]
    assert max_border_alpha == 0, f"Border alpha halo detected: {max_border_alpha}"
    assert center_alpha == 255, f"Center unexpectedly transparent: {center_alpha}"
    return version, (
        f"128x128 RGBA PNG roundtrip ({png_bytes} B); "
        f"border_max_alpha={max_border_alpha}, center_alpha={center_alpha}"
    )


def check_numpy() -> tuple[str, str]:
    import numpy as np

    version = np.__version__
    rng = np.random.default_rng(42)
    grid = rng.integers(1, 10, size=(9, 9), dtype=np.uint8)
    mask = (grid >= 5)
    count = int(mask.sum())
    assert grid.shape == (9, 9) and 0 < count < 81
    return version, f"9x9 uint8 mask op verified (cells>=5: {count}/81)"


def check_scipy() -> tuple[str, str]:
    import numpy as np
    import scipy
    from scipy import ndimage

    version = scipy.__version__
    # Synthetic ink wall with a 1px gap that binary_closing must seal watertight
    ink = np.zeros((64, 64), dtype=bool)
    ink[10, 10:54] = True
    ink[53, 10:54] = True
    ink[10:54, 10] = True
    ink[10:54, 53] = True
    ink[32, 10] = False  # deliberate 1px micro-gap in ink line

    sealed = ndimage.binary_closing(ink, structure=np.ones((3, 3), dtype=bool))
    assert bool(sealed[32, 10]) is True, "Morphological closing failed to seal 1px ink gap"

    # Inscribed-circle radius via Euclidean Distance Transform (coloring tap-target proof)
    interior = np.zeros((64, 64), dtype=bool)
    interior[11:53, 11:53] = True
    edt = ndimage.distance_transform_edt(interior)
    max_inscribed_r = float(edt.max())
    assert 20.0 <= max_inscribed_r <= 22.0, f"Unexpected EDT radius: {max_inscribed_r}"
    return version, (
        f"binary_closing sealed 1px ink gap; "
        f"EDT max inscribed radius={max_inscribed_r:.2f}px"
    )


def check_scikit_image() -> tuple[str, str]:
    import numpy as np
    import skimage
    from skimage.measure import label, regionprops
    from skimage.metrics import structural_similarity as ssim

    version = skimage.__version__

    # 1. Connected-component labeling (Coloring Page watertight region segmentation)
    # 100x100 white canvas divided by 2px black ink cross + 1 tiny 2x2 unclickable sliver
    ink = np.zeros((100, 100), dtype=bool)
    ink[0:2, :] = True
    ink[-2:, :] = True
    ink[:, 0:2] = True
    ink[:, -2:] = True
    ink[49:51, :] = True  # horizontal divider
    ink[:, 49:51] = True  # vertical divider
    # Box off a tiny 2x2 micro-sliver in top-left corner of quadrant 1
    ink[4:6, 2:6] = True
    ink[2:6, 4:6] = True

    fillable = ~ink
    labeled, num_regions = label(fillable, connectivity=1, return_num=True)
    props = regionprops(labeled)
    areas = sorted(int(p.area) for p in props)
    # Expected: 5 watertight regions (1 micro-sliver area=4 + 4 main quadrants)
    assert num_regions == 5, f"Expected 5 connected regions, got {num_regions} (areas={areas})"
    slivers = [a for a in areas if a < 25]
    assert slivers == [4], f"Expected micro-sliver area [4], got {slivers}"

    # 2. Structural diffing (Spot the Difference zero-drift proof)
    plate_a = np.full((64, 64), 240, dtype=np.uint8)
    plate_a[16:48, 16:48] = 120
    plate_b = plate_a.copy()
    # Apply one localized edit inside declared mask [20:32, 20:32]
    plate_b[20:32, 20:32] = 40

    mask = np.zeros((64, 64), dtype=bool)
    mask[20:32, 20:32] = True
    outside_max_diff = int(np.abs(plate_a.astype(np.int16) - plate_b.astype(np.int16))[~mask].max())
    score, diff_map = ssim(plate_a, plate_b, full=True, data_range=255)
    inside_min_ssim = float(diff_map[mask].min())

    assert outside_max_diff == 0, f"Unintended outside-mask AI drift detected: {outside_max_diff}"
    assert inside_min_ssim < 0.85, f"Intended difference not perceptually strong enough: {inside_min_ssim}"

    return version, (
        f"label(conn=1) found {num_regions} watertight regions (sliver={slivers[0]}px^2 caught); "
        f"SSIM diff outside_drift={outside_max_diff}, global_ssim={score:.4f}, inside_min_ssim={inside_min_ssim:.4f}"
    )


def check_rembg() -> tuple[str, str]:
    import numpy as np
    import onnxruntime as ort
    import pymatting
    import rembg
    from PIL import Image
    from rembg import bg

    version = _pkg_version("rembg")
    pymatting_ver = _pkg_version("pymatting")
    ort_ver = ort.__version__
    providers = ort.get_available_providers()

    # Run rembg's real PyMatting-backed alpha_matting_cutout on a synthetic 48x48 stamp
    # (exercises rembg + PyMatting without forcing a 176MB ONNX model download during smoke check)
    rgb = np.full((48, 48, 3), 25, dtype=np.uint8)  # dark background
    yy, xx = np.ogrid[:48, :48]
    dist = np.sqrt((xx - 24) ** 2 + (yy - 24) ** 2)
    rgb[dist <= 12] = [210, 88, 60]  # warm coral stamp foreground
    mask_arr = np.clip((14.0 - dist) * 64.0, 0, 255).astype(np.uint8)

    pil_img = Image.fromarray(rgb, mode="RGB")
    pil_mask = Image.fromarray(mask_arr, mode="L")
    cutout = bg.alpha_matting_cutout(
        pil_img,
        pil_mask,
        foreground_threshold=220,
        background_threshold=20,
        erode_structure_size=3,
    )
    cutout_arr = np.asarray(cutout)
    assert cutout_arr.shape == (48, 48, 4)
    border_alpha = int(
        max(
            cutout_arr[0, :, 3].max(),
            cutout_arr[-1, :, 3].max(),
            cutout_arr[:, 0, 3].max(),
            cutout_arr[:, -1, 3].max(),
        )
    )
    center_alpha = int(cutout_arr[24, 24, 3])
    assert border_alpha == 0 and center_alpha >= 250

    u2net_dir = Path.home() / ".u2net"
    cached_models = sorted(p.name for p in u2net_dir.glob("*.onnx")) if u2net_dir.exists() else []
    cache_note = f"cached={cached_models}" if cached_models else "u2net cache empty (lazy-downloads on first live cutout)"
    return version, (
        f"alpha_matting_cutout ok (border_alpha={border_alpha}, center_alpha={center_alpha}); "
        f"pymatting={pymatting_ver}, ort={ort_ver} ({','.join(providers)}); {cache_note}"
    )


def check_networkx() -> tuple[str, str]:
    import networkx as nx
    import random

    version = nx.__version__
    rng = random.Random(1337)
    G = nx.grid_2d_graph(6, 6)
    for u, v in G.edges():
        G[u][v]["weight"] = rng.random()

    # Spanning tree guarantees a perfect maze (connected + unique path between all cells)
    T = nx.minimum_spanning_tree(G, weight="weight")
    assert nx.is_tree(T), "Generated maze graph is not a tree!"
    path_len = nx.shortest_path_length(T, (0, 0), (5, 5))
    assert path_len >= 10
    return version, (
        f"6x6 perfect maze spanning tree verified (nodes={T.number_of_nodes()}, "
        f"edges={T.number_of_edges()}, unique_path_len={path_len})"
    )


def check_numba() -> tuple[str, str]:
    import numba

    version = numba.__version__

    @numba.njit
    def count_n_queens(n: int) -> int:
        # Bitmask backtracking solver kernel (mirrors Sudoku / Queens / Zip fast path)
        full_mask = (1 << n) - 1
        stack_cols = [0] * (n + 1)
        stack_d1 = [0] * (n + 1)
        stack_d2 = [0] * (n + 1)
        stack_avail = [0] * (n + 1)

        depth = 0
        stack_avail[0] = full_mask
        solutions = 0

        while depth >= 0:
            avail = stack_avail[depth]
            if avail == 0:
                depth -= 1
                continue
            bit = avail & -avail
            stack_avail[depth] = avail ^ bit
            if depth == n - 1:
                solutions += 1
            else:
                nxt = depth + 1
                c = stack_cols[depth] | bit
                d1 = (stack_d1[depth] | bit) << 1
                d2 = (stack_d2[depth] | bit) >> 1
                stack_cols[nxt] = c
                stack_d1[nxt] = d1
                stack_d2[nxt] = d2
                stack_avail[nxt] = full_mask & ~(c | d1 | d2)
                depth = nxt
        return solutions

    t0 = time.perf_counter()
    sols_8 = int(count_n_queens(8))
    compile_and_run_ms = (time.perf_counter() - t0) * 1000.0
    t1 = time.perf_counter()
    sols_10 = int(count_n_queens(10))
    hot_run_ms = (time.perf_counter() - t1) * 1000.0

    assert sols_8 == 92, f"Expected 92 solutions for 8-Queens, got {sols_8}"
    assert sols_10 == 724, f"Expected 724 solutions for 10-Queens, got {sols_10}"
    return version, (
        f"@njit bitmask solver verified (8-Queens={sols_8}, 10-Queens={sols_10}; "
        f"cold={compile_and_run_ms:.1f}ms, hot={hot_run_ms:.3f}ms)"
    )


def check_jsonschema() -> tuple[str, str]:
    import jsonschema
    from jsonschema import Draft202012Validator, ValidationError

    version = _pkg_version("jsonschema")
    schema = {
        "$schema": "https://json-schema.org/draft/2020-12/schema",
        "type": "object",
        "required": ["id", "puzzleType", "difficulty", "solutionCount"],
        "properties": {
            "id": {"type": "string", "minLength": 1},
            "puzzleType": {"enum": ["sudoku", "crossword", "nonogram", "coloring", "spot_diff"]},
            "difficulty": {"type": "integer", "minimum": 1, "maximum": 5},
            "solutionCount": {"const": 1},
        },
        "additionalProperties": False,
    }
    validator = Draft202012Validator(schema)

    valid_doc = {"id": "vol1_p01", "puzzleType": "sudoku", "difficulty": 2, "solutionCount": 1}
    validator.validate(valid_doc)

    # Negative test: multi-solution puzzle MUST be rejected
    bad_doc = {"id": "vol1_bad", "puzzleType": "sudoku", "difficulty": 2, "solutionCount": 2}
    rejected = False
    try:
        validator.validate(bad_doc)
    except ValidationError:
        rejected = True
    assert rejected, "jsonschema failed to reject invalid multi-solution puzzle!"
    return version, "Draft202012Validator accepted valid manifest & rejected solutionCount=2"


def check_edge_tts() -> tuple[str, str]:
    import edge_tts

    version = _pkg_version("edge-tts")
    assert hasattr(edge_tts, "Communicate") and hasattr(edge_tts, "VoicesManager")
    comm = edge_tts.Communicate("Page turn ready.", voice="en-US-AriaNeural")
    assert comm is not None
    return version, "Communicate & VoicesManager available (offline instantiation ok)"


def check_ffmpeg_ffprobe() -> tuple[str, str]:
    import numpy as np

    ffmpeg_bin = shutil.which("ffmpeg")
    ffprobe_bin = shutil.which("ffprobe")
    assert ffmpeg_bin, "ffmpeg not found on PATH"
    assert ffprobe_bin, "ffprobe not found on PATH"

    ver_out = subprocess.run(
        [ffmpeg_bin, "-version"], capture_output=True, text=True, check=True
    ).stdout.splitlines()[0]
    probe_ver = subprocess.run(
        [ffprobe_bin, "-version"], capture_output=True, text=True, check=True
    ).stdout.splitlines()[0]

    # Verify required filters & web audio encoders
    filters_out = subprocess.run(
        [ffmpeg_bin, "-hide_banner", "-filters"], capture_output=True, text=True, check=True
    ).stdout
    for flt in ("loudnorm", "rubberband", "silenceremove", "afade"):
        assert flt in filters_out, f"Required FFmpeg filter missing: {flt}"

    encoders_out = subprocess.run(
        [ffmpeg_bin, "-hide_banner", "-encoders"], capture_output=True, text=True, check=True
    ).stdout
    for enc in ("libopus", "libvorbis", "libmp3lame"):
        assert enc in encoders_out, f"Required FFmpeg encoder missing: {enc}"

    # End-to-end synthetic foley mastering smoke test (temp dir auto-cleaned)
    with tempfile.TemporaryDirectory(prefix="cp_audio_smoke_") as tmpdir:
        tmp = Path(tmpdir)
        wav_path = tmp / "raw_paper_brush.wav"
        ogg_path = tmp / "mastered.ogg"
        mp3_path = tmp / "mastered.mp3"

        # Generate 0.45s band-shaped noise burst with smooth paper-brush envelope
        sr = 48000
        n_samples = int(sr * 0.45)
        rng = np.random.default_rng(7)
        t = np.linspace(0.0, 0.45, n_samples, dtype=np.float64)
        env = np.sin(math.pi * (t / 0.45)) ** 2 * np.exp(-3.5 * t)
        # Simple 1-pole lowpass noise to avoid harsh aliasing
        raw_noise = rng.standard_normal(n_samples)
        shaped = np.convolve(raw_noise, np.ones(8) / 8.0, mode="same") * env * 0.45
        pcm16 = np.clip(shaped * 32767.0, -32767, 32767).astype(np.int16)

        with wave.open(str(wav_path), "wb") as wf:
            wf.setnchannels(1)
            wf.setsampwidth(2)
            wf.setframerate(sr)
            wf.writeframes(pcm16.tobytes())

        af_chain = "highpass=f=45,loudnorm=I=-16:TP=-1.5:LRA=11,afade=t=in:st=0:d=0.005,afade=t=out:st=0.42:d=0.03"

        # Encode .ogg (Opus)
        subprocess.run(
            [
                ffmpeg_bin, "-y", "-hide_banner", "-loglevel", "error",
                "-i", str(wav_path),
                "-af", af_chain,
                "-c:a", "libopus", "-b:a", "64k", "-ar", "48000",
                str(ogg_path),
            ],
            check=True,
        )

        # Encode .mp3 (LAME fallback)
        subprocess.run(
            [
                ffmpeg_bin, "-y", "-hide_banner", "-loglevel", "error",
                "-i", str(wav_path),
                "-af", af_chain,
                "-c:a", "libmp3lame", "-q:a", "4", "-ar", "44100",
                str(mp3_path),
            ],
            check=True,
        )

        # Probe both outputs with ffprobe
        ogg_meta = json.loads(
            subprocess.run(
                [ffprobe_bin, "-v", "error", "-show_format", "-show_streams", "-of", "json", str(ogg_path)],
                capture_output=True, text=True, check=True,
            ).stdout
        )
        mp3_meta = json.loads(
            subprocess.run(
                [ffprobe_bin, "-v", "error", "-show_format", "-show_streams", "-of", "json", str(mp3_path)],
                capture_output=True, text=True, check=True,
            ).stdout
        )

        ogg_codec = ogg_meta["streams"][0]["codec_name"]
        mp3_codec = mp3_meta["streams"][0]["codec_name"]
        ogg_bytes = ogg_path.stat().st_size
        mp3_bytes = mp3_path.stat().st_size
        assert ogg_codec == "opus" and ogg_bytes > 500
        assert mp3_codec == "mp3" and mp3_bytes > 500

    short_ver = ver_out.split("Copyright")[0].strip()
    return short_ver, (
        f"filters=[loudnorm,rubberband,silenceremove,afade]; "
        f"encoders=[libopus,libvorbis,libmp3lame]; "
        f"loudnorm E2E ok -> opus={ogg_bytes}B, mp3={mp3_bytes}B "
        f"(ffprobe={probe_ver.split('Copyright')[0].strip()})"
    )


def main() -> int:
    parser = argparse.ArgumentParser(description="Classic Puzzles live toolchain smoke verifier")
    parser.add_argument("--json", action="store_true", help="Emit structured JSON report")
    args = parser.parse_args()

    checks: list[tuple[str, Callable[[], tuple[str, str]]]] = [
        ("Pillow", check_pillow),
        ("numpy", check_numpy),
        ("scipy", check_scipy),
        ("scikit-image", check_scikit_image),
        ("rembg (+PyMatting/ORT)", check_rembg),
        ("networkx", check_networkx),
        ("numba", check_numba),
        ("jsonschema", check_jsonschema),
        ("edge-tts", check_edge_tts),
        ("ffmpeg / ffprobe", check_ffmpeg_ffprobe),
    ]

    results: list[CheckResult] = []
    overall_start = time.perf_counter()

    for name, fn in checks:
        t0 = time.perf_counter()
        try:
            version, details = fn()
            results.append(
                CheckResult(
                    name=name,
                    status="PASS",
                    version=version,
                    elapsed_ms=round((time.perf_counter() - t0) * 1000.0, 2),
                    details=details,
                )
            )
        except Exception as exc:  # noqa: BLE001
            results.append(
                CheckResult(
                    name=name,
                    status="FAIL",
                    version="error",
                    elapsed_ms=round((time.perf_counter() - t0) * 1000.0, 2),
                    details=f"{type(exc).__name__}: {exc}",
                )
            )

    total_ms = round((time.perf_counter() - overall_start) * 1000.0, 2)
    passed = sum(1 for r in results if r.status == "PASS")
    failed = len(results) - passed

    payload = {
        "python": sys.version.split()[0],
        "platform": sys.platform,
        "cwd": os.getcwd(),
        "passed": passed,
        "failed": failed,
        "total": len(results),
        "total_elapsed_ms": total_ms,
        "checks": [asdict(r) for r in results],
    }

    if args.json:
        print(json.dumps(payload, indent=2))
    else:
        print("=" * 78)
        print(f"CLASSIC PUZZLES TOOLCHAIN SMOKE VERIFIER | Python {payload['python']} ({payload['platform']})")
        print("=" * 78)
        for r in results:
            print(f"[{r.status}] {r.name:<24} | {r.version:<22} | {r.elapsed_ms:>7.1f} ms")
            print(f"       -> {r.details}")
        print("-" * 78)
        print(f"SUMMARY: {passed}/{len(results)} PASSED, {failed} FAILED | Total: {total_ms:.1f} ms")
        print("=" * 78)

    return 0 if failed == 0 else 1


if __name__ == "__main__":
    raise SystemExit(main())
