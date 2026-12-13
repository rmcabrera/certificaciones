#!/usr/bin/env python3
"""
Generate branded CertiPrep launcher icons, adaptive foregrounds, splash screens,
and PWA/web icons using Pillow with 4x supersampling.
Author: Roberto Cabrera (roberto.cabrera@iteraprocess.com)
"""

from __future__ import annotations

import math
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

NAVY = (15, 23, 42, 255)        # #0F172A
SLATE = (30, 41, 59, 255)       # #1E293B
AMBER = (255, 153, 0, 255)      # #FF9900
AMBER_LIGHT = (251, 191, 36, 255)
WHITE = (248, 250, 252, 255)


def draw_emblem(size: int, with_bg: bool = True, circle_mask: bool = False) -> Image.Image:
    scale = 4
    s = size * scale
    img = Image.new("RGBA", (s, s), NAVY if with_bg else (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)

    cx, cy = s / 2, s / 2

    if with_bg:
        # Subtle radial highlight
        for r in range(int(s * 0.48), 0, -int(max(1, s * 0.015))):
            t = 1 - (r / (s * 0.48))
            col = (
                int(15 + t * 18),
                int(23 + t * 24),
                int(42 + t * 32),
                255,
            )
            draw.ellipse([cx - r, cy - r, cx + r, cy + r], fill=col)

    # Draw outer hexagon shield
    shield_r = s * (0.36 if with_bg else 0.30)
    hex_pts = []
    for i in range(6):
        angle = math.radians(60 * i - 90)
        hex_pts.append((cx + shield_r * math.cos(angle), cy + shield_r * math.sin(angle)))
    draw.polygon(hex_pts, fill=SLATE, outline=AMBER)

    # Thick amber border around hexagon
    stroke_w = max(2, int(s * 0.032))
    for i in range(6):
        p1 = hex_pts[i]
        p2 = hex_pts[(i + 1) % 6]
        draw.line([p1, p2], fill=AMBER, width=stroke_w, joint="curve")

    # Inner amber checkmark
    p_a = (cx - shield_r * 0.38, cy + shield_r * 0.02)
    p_b = (cx - shield_r * 0.10, cy + shield_r * 0.30)
    p_c = (cx + shield_r * 0.40, cy - shield_r * 0.28)
    chk_w = max(3, int(s * 0.055))
    draw.line([p_a, p_b, p_c], fill=AMBER_LIGHT, width=chk_w, joint="curve")
    for pt in (p_a, p_b, p_c):
        r_cap = chk_w / 2
        draw.ellipse([pt[0] - r_cap, pt[1] - r_cap, pt[0] + r_cap, pt[1] + r_cap], fill=AMBER_LIGHT)

    if circle_mask:
        mask = Image.new("L", (s, s), 0)
        mdraw = ImageDraw.Draw(mask)
        mdraw.ellipse([0, 0, s - 1, s - 1], fill=255)
        out = Image.new("RGBA", (s, s), (0, 0, 0, 0))
        out.paste(img, (0, 0), mask)
        img = out

    return img.resize((size, size), Image.Resampling.LANCZOS)


def draw_splash(width: int, height: int) -> Image.Image:
    img = Image.new("RGBA", (width, height), NAVY)
    emblem_size = int(min(width, height) * 0.28)
    emblem = draw_emblem(emblem_size, with_bg=False)
    ex = (width - emblem_size) // 2
    ey = (height - emblem_size) // 2 - int(emblem_size * 0.12)
    img.paste(emblem, (ex, ey), emblem)

    draw = ImageDraw.Draw(img)
    font = ImageFont.load_default()
    title = "CertiPrep"
    bbox = draw.textbbox((0, 0), title, font=font)
    tw = bbox[2] - bbox[0]
    draw.text(((width - tw) // 2, ey + emblem_size + 16), title, fill=WHITE, font=font)
    return img.convert("RGB")


def main() -> None:
    root = Path(".")
    res = root / "android" / "app" / "src" / "main" / "res"

    mipmaps = {
        "mipmap-mdpi": 48,
        "mipmap-hdpi": 72,
        "mipmap-xhdpi": 96,
        "mipmap-xxhdpi": 144,
        "mipmap-xxxhdpi": 192,
    }
    for folder, px in mipmaps.items():
        d = res / folder
        d.mkdir(parents=True, exist_ok=True)
        draw_emblem(px, with_bg=True, circle_mask=False).save(d / "ic_launcher.png")
        draw_emblem(px, with_bg=True, circle_mask=True).save(d / "ic_launcher_round.png")
        fg_px = int(px * 108 / 48)
        draw_emblem(fg_px, with_bg=False, circle_mask=False).save(d / "ic_launcher_foreground.png")

    bg_xml = res / "values" / "ic_launcher_background.xml"
    bg_xml.write_text(
        '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#0F172A</color>\n</resources>\n',
        encoding="utf-8",
    )

    splashes = {
        "drawable": (480, 320),
        "drawable-port-mdpi": (320, 480),
        "drawable-port-hdpi": (480, 800),
        "drawable-port-xhdpi": (720, 1280),
        "drawable-port-xxhdpi": (960, 1600),
        "drawable-port-xxxhdpi": (1280, 1920),
        "drawable-land-mdpi": (480, 320),
        "drawable-land-hdpi": (800, 480),
        "drawable-land-xhdpi": (1280, 720),
        "drawable-land-xxhdpi": (1600, 960),
        "drawable-land-xxxhdpi": (1920, 1280),
    }
    for folder, (w, h) in splashes.items():
        d = res / folder
        d.mkdir(parents=True, exist_ok=True)
        draw_splash(w, h).save(d / "splash.png")

    # Web / PWA icons
    pub = root / "public"
    icons_dir = pub / "icons"
    icons_dir.mkdir(parents=True, exist_ok=True)
    draw_emblem(64, with_bg=True).save(pub / "favicon.png")
    draw_emblem(180, with_bg=True).save(icons_dir / "apple-touch-icon.png")
    draw_emblem(192, with_bg=True).save(icons_dir / "icon-192.png")
    draw_emblem(512, with_bg=True).save(icons_dir / "icon-512.png")
    print("Generated Android mipmaps, splash screens, and PWA icons successfully.")


if __name__ == "__main__":
    main()
