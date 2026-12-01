"""Render the pictures for the GitHub readme from the running dev server.

    npx vite --port 5173 --strictPort      (in another terminal)
    py tools/github.py [out folder]        default out folder: ../repo/docs/img

The pictures are real pages drawn with the kit (src/cards/Github.tsx) and filled from public/data, so they show
the current numbers. Each is photographed at twice its size and written as a PNG 1600 px wide:

    social preview.png   1280 by 640, the picture GitHub shows for the repository (upload it under Settings)
    leaderboard.png      the full form leaderboard
    how it works.png     one request, a calm answer and a Karen answer, marked by the scorer
    checks.png           the checks we ran on our own number
"""

import io
import pathlib
import sys

from PIL import Image
from playwright.sync_api import sync_playwright

sys.stdout.reconfigure(encoding="utf-8")
WEB = pathlib.Path(__file__).resolve().parent.parent
args = [a for a in sys.argv[1:] if not a.startswith("--")]
OUT = pathlib.Path(args[0]) if args else WEB.parent / "repo" / "docs" / "img"
BASE = "http://127.0.0.1:5173"
for a in sys.argv[1:]:
    if a.startswith("--base="):
        BASE = a.split("=", 1)[1]

# name of the card, file name, width the file is saved at (None: its own size)
CARDS = [
    ("social", "social preview.png", None),
    ("board", "leaderboard.png", 1600),
    ("how", "how it works.png", 1600),
    ("checks", "checks.png", 1600),
]


def render(browser, name):
    ctx = browser.new_context(viewport={"width": 1400, "height": 1000}, device_scale_factor=2, reduced_motion="reduce")
    page = ctx.new_page()
    problems = []
    page.on("console", lambda m: problems.append(m.text) if m.type == "error" else None)
    page.on("pageerror", lambda e: problems.append(str(e)))
    page.goto(f"{BASE}/card.html?card={name}")
    for attempt in range(6):
        try:
            page.wait_for_load_state("networkidle")
            page.wait_for_selector(f"[data-card={name}]" + ("" if name == "social" else "[data-ready=yes]"), timeout=8000)
            page.wait_for_function("document.fonts.status === 'loaded' && Array.from(document.images).every(i => i.complete && i.naturalWidth > 0)")
            page.wait_for_timeout(1200)
            break
        except Exception:
            if attempt == 5:
                raise
            page.wait_for_timeout(800)
    el = page.locator(f"[data-card={name}]")
    box = el.bounding_box()
    page.set_viewport_size({"width": 1400, "height": int(box["height"]) + 40})
    page.wait_for_timeout(300)
    box = el.bounding_box()
    png = page.screenshot(clip={"x": box["x"], "y": box["y"], "width": box["width"], "height": box["height"]})
    ctx.close()
    return Image.open(io.BytesIO(png)).convert("RGB"), (round(box["width"]), round(box["height"])), problems


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    notes = []
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for name, file, width in CARDS:
            im, (w, h), problems = render(browser, name)
            notes += [f"{name}: {x}" for x in problems]
            target = (w, h) if width is None else (width, round(width * h / w))
            im.resize(target, Image.LANCZOS).save(OUT / file, optimize=True)
            print("  ", file, target[0], "by", target[1])
        browser.close()
    if notes:
        print("\nto look at:")
        for n in notes:
            print("  ", n)
        sys.exit(1)


if __name__ == "__main__":
    main()
