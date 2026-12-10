import math
from collections import deque
from pathlib import Path
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parent.parent

SRC_BG = Path(r"C:/Users/Edoardo/.gemini/antigravity/brain/d94f6213-1db5-4ee0-8a08-79fc5d99a9ed/.user_uploaded/media_1796924087909_5090e571.webp")
SRC_SCRITTA = Path(r"C:/Users/Edoardo/.gemini/antigravity/brain/d94f6213-1db5-4ee0-8a08-79fc5d99a9ed/.user_uploaded/media_1796924087934_f13aa020.webp")
SRC_LOGO = Path(r"C:/Users/Edoardo/.gemini/antigravity/brain/d94f6213-1db5-4ee0-8a08-79fc5d99a9ed/.user_uploaded/media_1796924087944_96d39194.webp")


def smoothstep(edge0: float, edge1: float, x: float) -> float:
    t = max(0.0, min(1.0, (x - edge0) / max(1e-6, edge1 - edge0)))
    return t * t * (3.0 - 2.0 * t)


def keep_largest_central_components(mask: bytearray, w: int, h: int, seeds_rect=None, min_size: int = 800) -> bytearray:
    """Keep only connected components containing seeds or large foreground components (removes speckles)."""
    visited = bytearray(w * h)
    kept = bytearray(w * h)
    sx0, sy0, sx1, sy1 = seeds_rect if seeds_rect else (int(w * 0.2), int(h * 0.2), int(w * 0.8), int(h * 0.8))

    for idx in range(w * h):
        if not mask[idx] or visited[idx]:
            continue
        comp = []
        q = deque([idx])
        visited[idx] = 1
        touches_seed = False
        while q:
            cur = q.popleft()
            comp.append(cur)
            cx = cur % w
            cy = cur // w
            if sx0 <= cx <= sx1 and sy0 <= cy <= sy1:
                touches_seed = True
            if cx > 0 and mask[cur - 1] and not visited[cur - 1]:
                visited[cur - 1] = 1
                q.append(cur - 1)
            if cx + 1 < w and mask[cur + 1] and not visited[cur + 1]:
                visited[cur + 1] = 1
                q.append(cur + 1)
            if cy > 0 and mask[cur - w] and not visited[cur - w]:
                visited[cur - w] = 1
                q.append(cur - w)
            if cy + 1 < h and mask[cur + w] and not visited[cur + w]:
                visited[cur + w] = 1
                q.append(cur + w)
        if len(comp) >= min_size and touches_seed:
            for c in comp:
                kept[c] = 1
    return kept


def clean_logo_soloblocco() -> tuple[Image.Image, tuple[int, int, int, int]]:
    im = Image.open(SRC_LOGO).convert("RGBA")
    w, h = im.size
    px = bytearray(im.tobytes())
    cx = (w - 1) * 0.5
    cy = (h - 1) * 0.5

    # Track solid core pixels (cube + floating obsidian particles) separately from outer purple glow
    fg_mask = bytearray(w * h)
    solid_mask = bytearray(w * h)
    for i in range(w * h):
        r = px[i * 4]
        g = px[i * 4 + 1]
        b = px[i * 4 + 2]
        a = px[i * 4 + 3]
        if a < 16:
            continue
        x = i % w
        y = i // w
        dist = math.hypot(x - cx, y - cy) / w

        # Hexagon / isometric cube sits cleanly inside dist < 0.42
        is_cube_core = a >= 185 and dist < 0.425 and not (r > 180 and g > 180 and b < 140)
        is_purple_glow = (b > g + 16) and (b > 75) and ((r + b) > g * 2 + 28) and dist < 0.465
        if is_cube_core:
            solid_mask[i] = 1
            fg_mask[i] = 1
        elif is_purple_glow:
            fg_mask[i] = 1

    kept = keep_largest_central_components(
        fg_mask, w, h, seeds_rect=(int(w * 0.35), int(h * 0.35), int(w * 0.65), int(h * 0.65)), min_size=5000
    )
    solid_kept = keep_largest_central_components(
        solid_mask, w, h, seeds_rect=(int(w * 0.38), int(h * 0.38), int(w * 0.62), int(h * 0.62)), min_size=5000
    )

    # Bounding box of solid cube so extract_tight_cube_icon never clips any cube corner!
    min_x, min_y, max_x, max_y = w, h, 0, 0
    alpha_img = Image.new("L", (w, h), 0)
    a_buf = bytearray(w * h)

    for i in range(w * h):
        if not kept[i]:
            px[i * 4] = 0
            px[i * 4 + 1] = 0
            px[i * 4 + 2] = 0
            px[i * 4 + 3] = 0
            continue

        x = i % w
        y = i // w
        if solid_kept[i]:
            if x < min_x:
                min_x = x
            if x > max_x:
                max_x = x
            if y < min_y:
                min_y = y
            if y > max_y:
                max_y = y

        r = px[i * 4]
        g = px[i * 4 + 1]
        b = px[i * 4 + 2]
        a = px[i * 4 + 3]
        dist = math.hypot(x - cx, y - cy) / w

        # NEVER fade solid cube pixels; only smooth-fade translucent outer glow!
        if not solid_kept[i] and dist > 0.37:
            falloff = 1.0 - smoothstep(0.37, 0.46, dist)
            purple_purity = max(0.0, min(1.0, (b - g - 8) / 46.0))
            a = int(round(a * falloff * (0.28 + 0.72 * purple_purity)))

        if not solid_kept[i] and 0 < a < 180:
            if g > b * 0.85:
                g = int(b * 0.55)
            r = max(r, int(b * 0.45))

        px[i * 4] = r
        px[i * 4 + 1] = g
        px[i * 4 + 2] = b
        px[i * 4 + 3] = a
        a_buf[i] = a

    alpha_img.frombytes(bytes(a_buf))
    blurred_alpha = alpha_img.filter(ImageFilter.GaussianBlur(radius=1.0))
    ba = bytearray(blurred_alpha.tobytes())
    for i in range(w * h):
        if not solid_kept[i]:
            px[i * 4 + 3] = ba[i]
        if px[i * 4 + 3] < 6:
            px[i * 4] = 0
            px[i * 4 + 1] = 0
            px[i * 4 + 2] = 0
            px[i * 4 + 3] = 0

    return Image.frombytes("RGBA", (w, h), bytes(px)), (min_x, min_y, max_x, max_y)


def extract_tight_cube_icon(logo_rgba: Image.Image, cube_bbox: tuple[int, int, int, int]) -> Image.Image:
    """Create a tight-cropped crisp cube icon preserving all corners + soft outer purple glow."""
    w, h = logo_rgba.size
    min_x, min_y, max_x, max_y = cube_bbox
    side = max(max_x - min_x, max_y - min_y)
    # Add ~13% padding around the full cube vertices so glow & all 6 outer corners remain 100% crisp
    padded_half = int(side * 0.565)
    bcx = (min_x + max_x) // 2
    bcy = (min_y + max_y) // 2
    left = max(0, bcx - padded_half)
    top = max(0, bcy - padded_half)
    right = min(w, bcx + padded_half)
    bottom = min(h, bcy + padded_half)
    cropped = logo_rgba.crop((left, top, right, bottom))

    # Ensure square 1:1 canvas centered cleanly
    cw, ch = cropped.size
    sq_size = max(cw, ch)
    square = Image.new("RGBA", (sq_size, sq_size), (0, 0, 0, 0))
    square.paste(cropped, ((sq_size - cw) // 2, (sq_size - ch) // 2))
    return square


def clean_scritta() -> Image.Image:
    im = Image.open(SRC_SCRITTA).convert("RGBA")
    w, h = im.size
    px = bytearray(im.tobytes())

    fg_mask = bytearray(w * h)
    for i in range(w * h):
        r = px[i * 4]
        g = px[i * 4 + 1]
        b = px[i * 4 + 2]
        a = px[i * 4 + 3]
        if a < 18:
            continue
        x = i % w
        y = i // w
        if x < 18 or x > w - 18 or y < 24 or y > h - 36:
            continue
        is_core = a >= 215 and not (r > 180 and g > 180 and b < 140)
        is_purple_aura = (b > g + 14) and (b > 75) and ((r + b) > g * 2 + 24)
        if is_core or is_purple_aura:
            fg_mask[i] = 1

    kept = keep_largest_central_components(
        fg_mask, w, h, seeds_rect=(int(w * 0.12), int(h * 0.22), int(w * 0.88), int(h * 0.78)), min_size=450
    )

    alpha_img = Image.new("L", (w, h), 0)
    a_buf = bytearray(w * h)
    for i in range(w * h):
        if not kept[i]:
            px[i * 4] = 0
            px[i * 4 + 1] = 0
            px[i * 4 + 2] = 0
            px[i * 4 + 3] = 0
            continue
        r = px[i * 4]
        g = px[i * 4 + 1]
        b = px[i * 4 + 2]
        a = px[i * 4 + 3]
        if a < 210:
            purity = max(0.0, min(1.0, (b - g + 4) / 42.0))
            a = int(round(a * (0.15 + 0.85 * purity)))
            if g > b * 0.88:
                g = int(b * 0.62)
        px[i * 4] = r
        px[i * 4 + 1] = g
        px[i * 4 + 2] = b
        px[i * 4 + 3] = a
        a_buf[i] = a

    alpha_img.frombytes(bytes(a_buf))
    soft_alpha = alpha_img.filter(ImageFilter.GaussianBlur(radius=0.9))
    sa = bytearray(soft_alpha.tobytes())
    for i in range(w * h):
        if px[i * 4 + 3] < 210:
            px[i * 4 + 3] = min(px[i * 4 + 3], sa[i]) if px[i * 4 + 3] > 160 else sa[i]
        if px[i * 4 + 3] < 8:
            px[i * 4] = 0
            px[i * 4 + 1] = 0
            px[i * 4 + 2] = 0
            px[i * 4 + 3] = 0

    cleaned = Image.frombytes("RGBA", (w, h), bytes(px))
    bbox = cleaned.getbbox()
    if bbox:
        pad = 12
        crop_box = (
            max(0, bbox[0] - pad),
            max(0, bbox[1] - pad),
            min(w, bbox[2] + pad),
            min(h, bbox[3] + pad),
        )
        cleaned = cleaned.crop(crop_box)
    return cleaned


def prepare_backgrounds():
    bg = Image.open(SRC_BG).convert("RGB")
    out_launcher = ROOT / "src" / "assets" / "brand" / "background-obs.png"
    bg.save(out_launcher, format="PNG", optimize=True)

    # For in-game rotating panorama: smoothly dissolve the baked sky text box (y: 55..235, x: 255..770)
    # by horizontally interpolating across the clean surrounding aurora sky, so our crisp in-game
    # `scritta.png` stands alone without mirrored/double background lettering behind it!
    w, h = bg.size  # 1024 x 576
    clean_sky = bg.copy()
    cpx = bytearray(clean_sky.tobytes())
    opx = bg.tobytes()
    stride = w * 3
    tx0, tx1 = 245, 780
    ty0, ty1 = 50, 232
    for y in range(ty0, ty1):
        row = y * stride
        # Vertical fade weight so top/bottom of text patch blends seamlessly
        vy = 1.0
        if y < ty0 + 28:
            vy = smoothstep(ty0, ty0 + 28, y)
        elif y > ty1 - 36:
            vy = 1.0 - smoothstep(ty1 - 36, ty1, y)
        l_rgb = (opx[row + (tx0 - 18) * 3], opx[row + (tx0 - 18) * 3 + 1], opx[row + (tx0 - 18) * 3 + 2])
        r_rgb = (opx[row + (tx1 + 18) * 3], opx[row + (tx1 + 18) * 3 + 1], opx[row + (tx1 + 18) * 3 + 2])
        for x in range(tx0, tx1):
            t = (x - tx0) / (tx1 - tx0)
            vx = 1.0
            if x < tx0 + 48:
                vx = smoothstep(tx0, tx0 + 48, x)
            elif x > tx1 - 48:
                vx = 1.0 - smoothstep(tx1 - 48, tx1, x)
            blend = vy * vx
            for c in range(3):
                sky_val = l_rgb[c] * (1.0 - t) + r_rgb[c] * t
                orig_val = opx[row + x * 3 + c]
                cpx[row + x * 3 + c] = int(round(orig_val * (1.0 - blend) + sky_val * blend))

    blurred = Image.frombytes("RGB", (w, h), bytes(cpx)).filter(ImageFilter.GaussianBlur(radius=6.5))
    flipped = blurred.transpose(Image.FLIP_LEFT_RIGHT)
    pano = Image.new("RGB", (w * 2, h))
    pano.paste(blurred, (0, 0))
    pano.paste(flipped, (w, 0))

    # Crossfade 28px seam band at x=w and wrap edges x=0/2w
    blend_half = 14
    ppx = bytearray(pano.tobytes())
    pstride = (w * 2) * 3
    for y in range(h):
        row = y * pstride
        for dx in range(-blend_half, blend_half):
            x_center = w + dx
            t = (dx + blend_half) / (2.0 * blend_half)
            lx = (w - 1) - abs(dx)
            rx = w + abs(dx)
            for c in range(3):
                ppx[row + x_center * 3 + c] = int(round(ppx[row + lx * 3 + c] * (1.0 - t) + ppx[row + rx * 3 + c] * t))

    pano = Image.frombytes("RGB", (w * 2, h), bytes(ppx)).filter(ImageFilter.GaussianBlur(radius=1.0))
    out_mc = ROOT / "mod" / "obsidian-social" / "src" / "main" / "resources" / "assets" / "obsidian_social" / "textures" / "ui" / "background_obs_blur.png"
    out_mc.parent.mkdir(parents=True, exist_ok=True)
    pano.save(out_mc, format="PNG", optimize=True)
    print(f"[prepare-brand-assets] Saved backgrounds: {out_launcher}, {out_mc} ({pano.size})")


def main():
    brand_dir = ROOT / "src" / "assets" / "brand"
    brand_dir.mkdir(parents=True, exist_ok=True)
    build_dir = ROOT / "build"
    build_dir.mkdir(parents=True, exist_ok=True)
    res_icons_dir = ROOT / "resources" / "icons"
    res_icons_dir.mkdir(parents=True, exist_ok=True)
    mc_ui_dir = ROOT / "mod" / "obsidian-social" / "src" / "main" / "resources" / "assets" / "obsidian_social" / "textures" / "ui"
    mc_ui_dir.mkdir(parents=True, exist_ok=True)

    logo_full, cube_bbox = clean_logo_soloblocco()
    logo_full_512 = logo_full.resize((512, 512), Image.Resampling.LANCZOS)
    logo_full_512.save(brand_dir / "logo-soloblocco.png", format="PNG", optimize=True)

    cube_icon = extract_tight_cube_icon(logo_full, cube_bbox)
    cube_512 = cube_icon.resize((512, 512), Image.Resampling.LANCZOS)
    cube_256 = cube_icon.resize((256, 256), Image.Resampling.LANCZOS)
    cube_128 = cube_icon.resize((128, 128), Image.Resampling.LANCZOS)

    cube_512.save(build_dir / "icon.png", format="PNG", optimize=True)
    cube_512.save(
        build_dir / "icon.ico",
        format="ICO",
        sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)],
    )
    cube_256.save(res_icons_dir / "icon.png", format="PNG", optimize=True)
    cube_128.save(mc_ui_dir / "logo_block.png", format="PNG", optimize=True)
    print(f"[prepare-brand-assets] Saved logo-soloblocco & icons ({cube_icon.size}, bbox={cube_bbox})")

    scritta = clean_scritta()
    sw, sh = scritta.size
    launcher_w = min(960, sw)
    launcher_h = max(1, round(sh * (launcher_w / sw)))
    scritta_launcher = scritta.resize((launcher_w, launcher_h), Image.Resampling.LANCZOS)
    scritta_launcher.save(brand_dir / "scritta.png", format="PNG", optimize=True)

    mc_w = 512
    mc_h = max(1, round(sh * (mc_w / sw)))
    scritta_mc = scritta.resize((mc_w, mc_h), Image.Resampling.LANCZOS)
    scritta_mc.save(mc_ui_dir / "scritta.png", format="PNG", optimize=True)
    print(f"[prepare-brand-assets] Saved scritta: launcher={scritta_launcher.size}, mc={scritta_mc.size}")

    prepare_backgrounds()


if __name__ == "__main__":
    main()
