"""The pictures for KarenBench Labs, the account the project is published under. Writes ../brand/labs/:

    pfp.png        1024 by 1024   the mascot, fitted so the circle a profile picture is cut to never clips her
    pfp 400.png    400 by 400     the same, at the size X asks for
    banner.png     1500 by 500    the header for X (rendered from the dev server, see below)

    npx vite --port 5173 --strictPort      (in another terminal, for the banner)
    py tools/labs.py                       all three
    py tools/labs.py --pfp                 only the profile picture (needs no server)

Previews (the profile picture in a circle at three sizes, the banner with the circle where X puts it) go to shots/.
"""

import io
import pathlib
import sys

from PIL import Image, ImageDraw, ImageFilter

sys.stdout.reconfigure(encoding="utf-8")
WEB = pathlib.Path(__file__).resolve().parent.parent
ROOT = WEB.parent
OUT = ROOT / "brand" / "labs"
SHOTS = WEB / "shots"
# the mascot as the site serves her (the robot bench, the pick of 1 December 2026)
MASCOT = WEB / "public" / "img" / "mascot 1600.jpg"
BASE = "http://127.0.0.1:5173"

SIZE = 1024
# how much of the square the mascot takes. At 0.75 her feet, the widest low points, stay inside the circle.
FIT = 0.75


def pfp():
    src = Image.open(MASCOT).convert("RGB")
    ground = src.getpixel((8, 8))
    side = round(SIZE * FIT)
    small = src.resize((side, side), Image.LANCZOS)
    # her floor shadow runs to the edge of the picture: fade the edges into the ground so no seam shows
    mask = Image.new("L", (side, side), 0)
    edge = round(side * 0.05)
    ImageDraw.Draw(mask).rectangle([edge, edge, side - edge, side - edge], fill=255)
    mask = mask.filter(ImageFilter.GaussianBlur(edge * 0.45))
    canvas = Image.new("RGB", (SIZE, SIZE), ground)
    at = ((SIZE - side) // 2, (SIZE - side) // 2 - round(SIZE * 0.012))
    canvas.paste(small, at, mask)
    OUT.mkdir(parents=True, exist_ok=True)
    canvas.save(OUT / "pfp.png", optimize=True)
    canvas.resize((400, 400), Image.LANCZOS).save(OUT / "pfp 400.png", optimize=True)

    # what it looks like in a circle, large and small
    sheet = Image.new("RGB", (760, 440), (225, 228, 223))
    x = 20
    for d in (400, 160, 48):
        im = canvas.resize((d, d), Image.LANCZOS)
        m = Image.new("L", (d * 4, d * 4), 0)
        ImageDraw.Draw(m).ellipse([0, 0, d * 4 - 1, d * 4 - 1], fill=255)
        sheet.paste(im, (x, 20), m.resize((d, d), Image.LANCZOS))
        x += d + 30
    SHOTS.mkdir(exist_ok=True)
    sheet.save(SHOTS / "labs pfp preview.png")
    print("   brand/labs/pfp.png, pfp 400.png   preview: shots/labs pfp preview.png")
    return canvas


def banner(profile):
    from playwright.sync_api import sync_playwright

    with sync_playwright() as p:
        b = p.chromium.launch()
        ctx = b.new_context(viewport={"width": 1600, "height": 700}, device_scale_factor=2, reduced_motion="reduce")
        page = ctx.new_page()
        problems = []
        page.on("pageerror", lambda e: problems.append(str(e)))
        page.goto(f"{BASE}/card.html?card=labsBanner")
        page.wait_for_load_state("networkidle")
        page.wait_for_selector("[data-card=labsBanner]")
        page.wait_for_function("document.fonts.status === 'loaded' && Array.from(document.images).every(i => i.complete && i.naturalWidth > 0)")
        page.wait_for_timeout(1200)
        box = page.locator("[data-card=labsBanner]").bounding_box()
        png = page.screenshot(clip={"x": box["x"], "y": box["y"], "width": 1500, "height": 500})
        b.close()
    im = Image.open(io.BytesIO(png)).convert("RGB").resize((1500, 500), Image.LANCZOS)
    OUT.mkdir(parents=True, exist_ok=True)
    im.save(OUT / "banner.png", optimize=True)

    # as X shows it: the profile picture in a circle over the bottom left, on a strip of page below
    view = Image.new("RGB", (1500, 640), (255, 255, 255))
    view.paste(im, (0, 0))
    d = 266
    ring = Image.new("L", (d * 4, d * 4), 0)
    ImageDraw.Draw(ring).ellipse([0, 0, d * 4 - 1, d * 4 - 1], fill=255)
    ring = ring.resize((d, d), Image.LANCZOS)
    view.paste(Image.new("RGB", (d, d), (255, 255, 255)), (40, 500 - d // 2), ring)
    inner = d - 16
    m2 = Image.new("L", (inner * 4, inner * 4), 0)
    ImageDraw.Draw(m2).ellipse([0, 0, inner * 4 - 1, inner * 4 - 1], fill=255)
    view.paste(profile.resize((inner, inner), Image.LANCZOS), (48, 500 - d // 2 + 8), m2.resize((inner, inner), Image.LANCZOS))
    view.save(SHOTS / "labs banner preview.png")
    print("   brand/labs/banner.png   preview: shots/labs banner preview.png")
    if problems:
        print("to look at:", problems)
        sys.exit(1)


if __name__ == "__main__":
    picture = pfp()
    if "--pfp" not in sys.argv:
        banner(picture)
