"""
Surgical matched-fiber repair for Issue No. 05 Hangman Stage 0 Master
([P1][V5-HANGMAN-STAGE0-CLEAT3-MISSING-ROPE]).

Cleat #3 (3rd from left, right in front of the Star-Gardener's boots) had a
complete braided hitch around its brass horn but no taut mooring rope rising
from it. Cleats #1 and #2 moor tautly up-right into the wooden hand-spool,
while Cleats #4, #5, and #6 moor tautly up into the kite's brass bridle ring.

This script extracts the artist's REAL hand-inked twisted hemp rope texture
directly along Cleat #4's clean taut rising rope (exact ink weight, sunlit
highlights, watercolor grain, and braid twist), builds a clean zero-halo
sub-pixel alpha mask, and warps it seamlessly from behind Cleat #3's top
hitch wrap (765, 971) straight up into the underside of the wooden hand-spool
coil (874, 718) — achieving 3-left / 3-right symmetric taut mooring across
all 6 brass cleats before Stages 1..6 anchor to Stage 0.
"""

from __future__ import annotations

import math
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[2]
BACKUP_PATH = ROOT / "assets-raw/art/vol5-stargardener-stage0-master.pre-cleat3.png"
MASTER_PATH = ROOT / "assets-raw/art/vol5-stargardener-stage0-master.png"
QA_PATH = ROOT / "assets-raw/art/qa-vol5-stage0-cleat3-fix.png"


def _bilinear(arr: np.ndarray, x: np.ndarray, y: np.ndarray) -> np.ndarray:
    h, w = arr.shape[:2]
    x = np.clip(x, 0.0, w - 1.001)
    y = np.clip(y, 0.0, h - 1.001)
    x0 = np.floor(x).astype(np.int32)
    y0 = np.floor(y).astype(np.int32)
    x1 = np.minimum(x0 + 1, w - 1)
    y1 = np.minimum(y0 + 1, h - 1)
    fx = (x - x0)[..., None]
    fy = (y - y0)[..., None]
    top = arr[y0, x0] * (1.0 - fx) + arr[y0, x1] * fx
    bot = arr[y1, x0] * (1.0 - fx) + arr[y1, x1] * fx
    return top * (1.0 - fy) + bot * fy


def find_cleat4_rope_axis(rgb: np.ndarray) -> tuple[float, float, float, float]:
    """Locate exact top/bottom centerline points of Cleat #4's taut rope (y=645..925)."""
    lum = 0.299 * rgb[..., 0] + 0.587 * rgb[..., 1] + 0.114 * rgb[..., 2]
    ys = np.arange(650, 920, 4)
    xs = []
    valid_y = []
    # Rough initial line: (1016, 650) -> (988, 920)
    for y in ys:
        x_est = 1016.0 + (988.0 - 1016.0) * (y - 650.0) / (920.0 - 650.0)
        x_lo = int(x_est - 22)
        x_hi = int(x_est + 22)
        row = lum[y, x_lo:x_hi]
        # The rope has two sharp dark ink borders ~8-11px apart with bright core between
        # Find leftmost and rightmost local minima below 105
        dark = np.where(row < 110)[0]
        if len(dark) >= 4:
            # Find contiguous span of rope (first dark ink edge to last dark ink edge)
            # Filter out outliers > 15px from median
            med = np.median(dark)
            near = dark[np.abs(dark - med) <= 9]
            if len(near) >= 2:
                left_edge = near[0]
                right_edge = near[-1]
                width = right_edge - left_edge
                if 5.5 <= width <= 13.5:
                    cx = x_lo + 0.5 * (left_edge + right_edge)
                    xs.append(cx)
                    valid_y.append(float(y))
    # Robust linear fit x = a * y + b
    vy = np.array(valid_y)
    vx = np.array(xs)
    coeffs = np.polyfit(vy, vx, 1)
    # Refine inliers
    resid = np.abs(vx - np.polyval(coeffs, vy))
    inliers = resid < 1.5
    coeffs = np.polyfit(vy[inliers], vx[inliers], 1)
    y_bot = 918.0
    y_top = 755.0
    x_bot = float(np.polyval(coeffs, y_bot))
    x_top = float(np.polyval(coeffs, y_top))
    print(
        f"Detected Cleat #4 clean plank rope axis: bot=({x_bot:.2f}, {y_bot:.1f}) -> "
        f"top=({x_top:.2f}, {y_top:.1f}), inliers={int(inliers.sum())}/{len(vy)}"
    )
    return x_bot, y_bot, x_top, y_top


def extract_rope_strip(
    rgb: np.ndarray,
    x_bot: float,
    y_bot: float,
    x_top: float,
    y_top: float,
    half_w: float = 6.5,
) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """
    Extract a straightened rope strip [L, W, 3] and per-row half-width profile
    by sampling perpendicular to the detected axis of Cleat #4's rope.
    """
    dx = x_top - x_bot
    dy = y_top - y_bot
    length = math.hypot(dx, dy)
    tx, ty = dx / length, dy / length  # tangent along rope (bottom -> top)
    nx, ny = -ty, tx  # normal (pointing left-ish when going up; make nx > 0 -> right)
    if nx < 0:
        nx, ny = -nx, -ny

    n_s = int(round(length * 2))  # 0.5px longitudinal resolution
    n_u = int(round(half_w * 4)) + 1  # 0.25px cross-sectional resolution
    s_vals = np.linspace(0.0, length, n_s)
    u_vals = np.linspace(-half_w, half_w, n_u)
    S, U = np.meshgrid(s_vals, u_vals, indexing="ij")
    sx = x_bot + tx * S + nx * U
    sy = y_bot + ty * S + ny * U
    strip_rgb = _bilinear(rgb, sx, sy)  # [n_s, n_u, 3]

    # Measure exact left & right dark ink border per longitudinal slice
    lum = 0.299 * strip_rgb[..., 0] + 0.587 * strip_rgb[..., 1] + 0.114 * strip_rgb[..., 2]
    left_u = np.zeros(n_s)
    right_u = np.zeros(n_s)
    mid_idx = n_u // 2
    for i in range(n_s):
        row = lum[i]
        # Left ink edge: darkest pixel in u in [-5.5, -1.8]
        l_mask = (u_vals >= -5.6) & (u_vals <= -1.8)
        r_mask = (u_vals >= 1.8) & (u_vals <= 5.6)
        l_idx = np.where(l_mask)[0]
        r_idx = np.where(r_mask)[0]
        l_min = l_idx[int(np.argmin(row[l_idx]))]
        r_min = r_idx[int(np.argmin(row[r_idx]))]
        # Step slightly outward (~0.75px) to capture outer half of dark ink stroke
        left_u[i] = u_vals[l_min] - 0.85
        right_u[i] = u_vals[r_min] + 0.85

    # Fit smooth linear left/right ink border envelopes (eliminates any local background-crossing pinch)
    idx_s = np.arange(n_s, dtype=np.float64)
    l_coef = np.polyfit(idx_s, left_u, 1)
    r_coef = np.polyfit(idx_s, right_u, 1)
    left_s = np.polyval(l_coef, idx_s)
    right_s = np.polyval(r_coef, idx_s)
    print(
        f"Linear-fitted rope strip width: bottom={right_s[0]-left_s[0]:.2f}px, "
        f"mid={right_s[n_s//2]-left_s[n_s//2]:.2f}px, top={right_s[-1]-left_s[-1]:.2f}px"
    )

    # Build clean smooth alpha mask inside [left_s, right_s] with 0.85px AA ramp
    alpha = np.zeros((n_s, n_u), dtype=np.float32)
    for i in range(n_s):
        d_left = U[i] - left_s[i]
        d_right = right_s[i] - U[i]
        d_in = np.minimum(d_left, d_right)
        # Smoothstep over [-0.45, +0.55]
        t = np.clip((d_in + 0.35) / 0.90, 0.0, 1.0)
        alpha[i] = t * t * (3.0 - 2.0 * t)

    # Clean outer fringe colors: clamp edge pixels slightly toward dark ink so
    # zero bright deck/cloud background leaks in the anti-aliased fringe!
    for i in range(n_s):
        fringe = (alpha[i] > 0.0) & (alpha[i] < 0.85)
        if np.any(fringe):
            # Dark sepia ink tone matching the artist's pen (#382A1D)
            ink_rgb = np.array([56.0, 42.0, 29.0], dtype=np.float32)
            blend = np.clip((0.85 - alpha[i, fringe]) / 0.85, 0.0, 1.0)[..., None] * 0.72
            strip_rgb[i, fringe] = strip_rgb[i, fringe] * (1.0 - blend) + ink_rgb * blend

    return strip_rgb, alpha, u_vals


def main() -> None:
    if not BACKUP_PATH.exists():
        raise FileNotFoundError(f"Missing untouched backup: {BACKUP_PATH}")

    base = Image.open(BACKUP_PATH).convert("RGBA")
    rgb = np.array(base, dtype=np.float32)[..., :3]
    h, w = rgb.shape[:2]

    # 1. Extract real braided hemp strip from Cleat #4's clean taut rope
    c4_xb, c4_yb, c4_xt, c4_yt = find_cleat4_rope_axis(rgb)
    half_w = 6.5
    strip_rgb, strip_alpha, u_vals = extract_rope_strip(rgb, c4_xb, c4_yb, c4_xt, c4_yt, half_w=half_w)
    n_s, n_u = strip_alpha.shape

    # 2. Target taut rope geometry: Cleat #3 top hitch wrap -> Spool wound coil underside
    # Cleat #3 top-right horn hitch peak is around (764, 970); tuck cleanly down to y=976
    # Spool bottom wound coil edge is at (874, 718); tuck cleanly up into y=714
    p0 = np.array([761.5, 976.5], dtype=np.float64)
    p1 = np.array([874.5, 714.5], dtype=np.float64)
    vec = p1 - p0
    tgt_len = float(np.hypot(vec[0], vec[1]))
    tx, ty = vec[0] / tgt_len, vec[1] / tgt_len
    nx, ny = -ty, tx
    if nx < 0:
        nx, ny = -nx, -ny

    # 3. Render rope overlay + subtle cast shadow on a full-size RGBA canvas
    rope_rgb = np.zeros((h, w, 3), dtype=np.float32)
    rope_a = np.zeros((h, w), dtype=np.float32)
    shadow_a = np.zeros((h, w), dtype=np.float32)

    # Bounding box for fast vectorized evaluation
    bx0 = max(0, int(min(p0[0], p1[0]) - 24))
    bx1 = min(w, int(max(p0[0], p1[0]) + 28))
    by0 = max(0, int(min(p0[1], p1[1]) - 20))
    by1 = min(h, int(max(p0[1], p1[1]) + 24))

    yy, xx = np.mgrid[by0:by1, bx0:bx1].astype(np.float64)
    rx = xx - p0[0]
    ry = yy - p0[1]
    # Project into (s, u) rope coordinates
    s_proj = rx * tx + ry * ty
    u_proj = rx * nx + ry * ny

    # Slight gentle curve right at the final 10px into the spool coil so it feels wound in
    in_span = (s_proj >= -2.0) & (s_proj <= tgt_len + 2.0) & (np.abs(u_proj) <= half_w + 1.0)

    # Map s_proj in [0, tgt_len] smoothly across our clean 163px strip (tiled seamlessly with
    # phase-matched overlap so twist pitch stays identical to Cleat #4 with zero stretching!)
    # Strip length is ~164px (n_s ~ 328 at 0.5px step); repeat period ~150px matched to twist cycle
    s_frac = np.clip(s_proj / tgt_len, 0.0, 1.0)
    scale_u = 1.03 - 0.14 * s_frac  # ~9.6px at cleat #3 tapering smoothly to ~8.0px at spool
    u_src = u_proj / scale_u

    # Direct 1:1 longitudinal scale (no vertical stretch of braid twist) with smooth ping-pong/wrap blend
    # Period matched to ~144px (exact multiple of hemp twist cycle ~18px)
    period_s = min(float(n_s - 12), 288.0)  # in 0.5px units -> 144px
    si_raw = (s_proj * 2.0) % period_s
    si = np.clip(si_raw, 0.0, n_s - 1.001)
    # Cross-fade seam over 12 samples (6px) at wrap boundary so transition is invisible
    ui = ((u_src + half_w) / (2.0 * half_w)) * (n_u - 1)

    valid = in_span & (ui >= 0.0) & (ui <= n_u - 1.001)
    sampled_rgb = _bilinear(strip_rgb, ui, si)
    sampled_a = _bilinear(strip_alpha[..., None], ui, si)[..., 0]
    seam_w = np.clip((period_s - si_raw) / 14.0, 0.0, 1.0)
    need_blend = (si_raw > period_s - 14.0) & valid
    if np.any(need_blend):
        si_alt = np.clip(si_raw - period_s + 14.0, 0.0, n_s - 1.001)
        alt_rgb = _bilinear(strip_rgb, ui, si_alt)
        alt_a = _bilinear(strip_alpha[..., None], ui, si_alt)[..., 0]
        w_s = seam_w[..., None]
        sampled_rgb = np.where(need_blend[..., None], sampled_rgb * w_s + alt_rgb * (1.0 - w_s), sampled_rgb)
        sampled_a = np.where(need_blend, sampled_a * seam_w + alt_a * (1.0 - seam_w), sampled_a)
    sampled_a = np.where(valid, sampled_a, 0.0)

    # 4. Sculpt natural tuck-in masks at BOTH ends:
    # (a) Bottom end (Cleat #3 hitch): emerges cleanly from behind the peak of Cleat #3's top-right loop
    cleat_arc_y = 970.8 + 0.032 * (xx - 763.5) ** 2
    bot_tuck = np.clip((cleat_arc_y - yy) / 2.4, 0.0, 1.0)
    bot_tuck = bot_tuck * bot_tuck * (3.0 - 2.0 * bot_tuck)

    # (b) Top end (Spool wound coils): in qa-spool-micro.png, the bottom dark ink outline of the
    # wound spool coils runs cleanly along a gently tilted line from (860, 723.5) to (890, 718.5).
    spool_bot_y = 723.5 - (5.0 / 30.0) * (xx - 860.0)
    # Let the rope tuck smoothly UP into the bottom edge of the spool coils (fading over 3.5px above spool_bot_y)
    top_tuck = np.clip((yy - (spool_bot_y - 3.2)) / 3.8, 0.0, 1.0)
    top_tuck = top_tuck * top_tuck * (3.0 - 2.0 * top_tuck)

    # Subtle darkening right inside the 8px exit shadow under the spool drum & right behind cleat hitch
    spool_ao = 1.0 - 0.24 * np.exp(-np.maximum(0.0, yy - spool_bot_y) / 7.5)
    cleat_ao = 1.0 - 0.20 * np.exp(-np.maximum(0.0, cleat_arc_y - yy) / 6.0)
    sampled_rgb = sampled_rgb * (spool_ao * cleat_ao)[..., None]

    final_a = sampled_a * bot_tuck * top_tuck
    rope_rgb[by0:by1, bx0:bx1] = sampled_rgb
    rope_a[by0:by1, bx0:bx1] = final_a

    # 5. Subtle warm cast shadow offset (+3.5px right, +2.5px down) so rope sits physically in 3D space
    # Stronger slightly near the deck/boot and spool; gentle across the emerald apron
    sh_rx = (xx - 3.2) - p0[0]
    sh_ry = (yy - 2.2) - p0[1]
    sh_s = sh_rx * tx + sh_ry * ty
    sh_u = sh_rx * nx + sh_ry * ny
    sh_in = (sh_s >= 6.0) & (sh_s <= tgt_len - 4.0) & (np.abs(sh_u) <= 5.0)
    sh_val = np.where(sh_in, np.exp(-0.5 * (sh_u / 2.2) ** 2), 0.0) * bot_tuck * top_tuck
    # Keep shadow delicate (max ~0.16 opacity) and soft
    shadow_img = Image.fromarray((np.clip(sh_val * 255.0, 0, 255)).astype(np.uint8), mode="L")
    shadow_img = shadow_img.filter(ImageFilter.GaussianBlur(radius=1.6))
    shadow_a[by0:by1, bx0:bx1] = (np.array(shadow_img, dtype=np.float32) / 255.0) * 0.16

    # Composite: base -> warm dark sepia cast shadow -> matched-fiber rope
    out_rgb = rgb.copy()
    shadow_tint = np.array([42.0, 30.0, 20.0], dtype=np.float32)
    sa = shadow_a[..., None] * (1.0 - rope_a[..., None])
    out_rgb = out_rgb * (1.0 - sa) + shadow_tint * sa

    ra = rope_a[..., None]
    out_rgb = out_rgb * (1.0 - ra) + rope_rgb * ra
    out_rgb = np.clip(out_rgb, 0, 255).astype(np.uint8)

    out_rgba = np.dstack([out_rgb, np.full((h, w), 255, dtype=np.uint8)])
    out_im = Image.fromarray(out_rgba, mode="RGBA")
    out_im.save(MASTER_PATH)
    print(f"Saved repaired Stage 0 master: {MASTER_PATH}")

    # 6. Render 200% zoom Before vs After + Full-Frame QA sheet
    # Crop centered on Cleat #3 -> Spool (x=620..960, y=640..1050) -> 340x410 -> 2x = 680x820
    crop_box = (610, 630, 960, 1050)
    cw, ch = crop_box[2] - crop_box[0], crop_box[3] - crop_box[1]
    before_2x = base.crop(crop_box).resize((cw * 2, ch * 2), Image.Resampling.BICUBIC)
    after_2x = out_im.crop(crop_box).resize((cw * 2, ch * 2), Image.Resampling.BICUBIC)

    # Full-frame preview scaled to width 1360
    full_w = cw * 4 + 20
    full_h = int(round(full_w * h / w))
    full_scaled = out_im.resize((full_w, full_h), Image.Resampling.LANCZOS)

    pad = 20
    header_h = 36
    qa_w = cw * 4 + pad * 3
    qa_h = header_h + ch * 2 + pad + header_h + full_h + pad
    qa = Image.new("RGB", (qa_w, qa_h), (245, 240, 230))
    draw = ImageDraw.Draw(qa)

    draw.text((pad, 10), "BEFORE (200% ZOOM) - Cleat #3 Missing Rope", fill=(160, 35, 30))
    draw.text((pad * 2 + cw * 2, 10), "AFTER (200% ZOOM) - Cleat #3 Matched-Fiber Taut Rope -> Spool", fill=(25, 110, 55))
    qa.paste(before_2x.convert("RGB"), (pad, header_h))
    qa.paste(after_2x.convert("RGB"), (pad * 2 + cw * 2, header_h))

    y_full_hdr = header_h + ch * 2 + pad
    draw.text((pad, y_full_hdr + 10), "FULL-FRAME STAGE 0 MASTER - ALL 6 CLEATS TAUT (3 -> SPOOL, 3 -> BRIDLE RING)", fill=(28, 27, 25))
    qa.paste(full_scaled.convert("RGB"), (pad, y_full_hdr + header_h))

    qa.save(QA_PATH)
    print(f"Saved 200% zoom QA sheet: {QA_PATH}")


if __name__ == "__main__":
    main()
