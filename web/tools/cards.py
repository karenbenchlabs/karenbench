"""Render the share pictures from the running dev server.

    npx vite --port 5173 --strictPort      (in another terminal)
    py tools/cards.py                      render and write the three files
    py tools/cards.py --look               only write previews to shots/, change nothing else
    py tools/cards.py --base http://127.0.0.1:5173

The pictures are real pages drawn with the kit (src/cards). This script photographs them at twice the
size and scales them down, so the lettering is clean.

    public/img/og.jpg      1200 by 630   what X and Telegram show for the link
    ../brand/og.png        the same picture as PNG
    ../brand/banner.png    1500 by 500   the X profile header

Previews, full size and 400 px wide (the size of a card in a timeline), go to shots/.
The workbench page /card.html is used rather than /?card=og, so this works while other sections are
half written.
"""

import argparse
import io
import pathlib
import sys

from PIL import Image
from playwright.sync_api import sync_playwright

WEB = pathlib.Path(__file__).resolve().parent.parent
SHOTS = WEB / "shots"
BRAND = WEB.parent / "brand"

CARDS = [
    ("og", 1200, 630),
    ("banner", 1500, 500),
]


def render(browser, base, name, width, height):
    ctx = browser.new_context(viewport={"width": width, "height": height}, device_scale_factor=2, reduced_motion="reduce")
    page = ctx.new_page()
    problems = []
    page.on("console", lambda m: problems.append(m.text) if m.type == "error" else None)
    page.on("pageerror", lambda e: problems.append(str(e)))
    page.goto(f"{base}/card.html?card={name}")
    # the dev server may reload the page once (first run, or someone saved a file): wait until it stays put
    for attempt in range(6):
        try:
            page.wait_for_load_state("networkidle")
            page.wait_for_selector(f"[data-card={name}]")
            page.wait_for_function("document.fonts.status === 'loaded' && Array.from(document.images).every(i => i.complete && i.naturalWidth > 0)")
            page.wait_for_timeout(900)
            page.evaluate("1")
            break
        except Exception:
            if attempt == 5:
                raise
            page.wait_for_timeout(800)
    box = page.locator(f"[data-card={name}]").bounding_box()
    if round(box["width"]) != width or round(box["height"]) != height:
        problems.append(f"{name} is {box['width']} by {box['height']}, wanted {width} by {height}")
    png = page.screenshot(clip={"x": box["x"], "y": box["y"], "width": width, "height": height})
    ctx.close()
    big = Image.open(io.BytesIO(png)).convert("RGB")
    return big.resize((width, height), Image.LANCZOS), problems


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", default="http://127.0.0.1:5173")
    ap.add_argument("--look", action="store_true", help="previews only")
    args = ap.parse_args()

    SHOTS.mkdir(exist_ok=True)
    notes = []
    with sync_playwright() as p:
        browser = p.chromium.launch()
        pictures = {}
        for name, w, h in CARDS:
            pictures[name], problems = render(browser, args.base, name, w, h)
            notes += [f"{name}: {x}" for x in problems]
        browser.close()

    for name, im in pictures.items():
        im.save(SHOTS / f"card {name}.png")
        small = im.resize((400, round(400 * im.height / im.width)), Image.LANCZOS)
        small.save(SHOTS / f"card {name} 400.png")
        print("  ", f"shots/card {name}.png", "and", f"shots/card {name} 400.png")

    if notes:
        print("\nto look at:")
        for n in notes:
            print("  ", n)
        sys.exit(1)

    if not args.look:
        og = pictures["og"]
        og.save(WEB / "public" / "img" / "og.jpg", quality=90, optimize=True, progressive=True, subsampling=0)
        og.save(BRAND / "og.png", optimize=True)
        pictures["banner"].save(BRAND / "banner.png", optimize=True)
        print("   public/img/og.jpg, ../brand/og.png, ../brand/banner.png written")


if __name__ == "__main__":
    main()
