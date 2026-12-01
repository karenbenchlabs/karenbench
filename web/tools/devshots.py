"""Screenshots of the foundation sections from a running dev server, for use while other sections are
being written (tools/shots.py needs a build; this does not).

    py tools/devshots.py                               every size below
    py tools/devshots.py --only tablet                 sizes whose name contains this text
    py tools/devshots.py --base http://127.0.0.1:5173

It opens /card.html?view=frame: header, hero, proof and footer on their own, with the real feed through
the dev server's proxy. Pictures go to shots/ with names that start with "dev".
It also checks three things and says so: every model button in the phone tray is at least 40 px each way,
nothing beside the meter names a model or a score while the needle is at full scale, and no size scrolls
sideways.
"""

import argparse
import pathlib
import sys

from playwright.sync_api import sync_playwright

WEB = pathlib.Path(__file__).resolve().parent.parent
SHOTS = WEB / "shots"

SIZES = [
    ("phone 390", 390, 844, 2),
    ("phone 360", 360, 740, 2),
    ("tablet 640", 640, 960, 1),
    ("tablet 820", 820, 1180, 1),
    ("tablet 1024", 1024, 768, 1),
    ("laptop 1280", 1280, 800, 1),
    ("desktop 1440", 1440, 900, 1),
    ("wide 1920", 1920, 1080, 1),
]

READOUT = "document.querySelector('[class*=readout]')"


def open_frame(browser, base, w, h, scale):
    ctx = browser.new_context(viewport={"width": w, "height": h}, device_scale_factor=scale, is_mobile=w < 700, has_touch=w < 1100)
    page = ctx.new_page()
    problems = []
    page.on("pageerror", lambda e: problems.append(str(e)))
    page.goto(f"{base}/card.html?view=frame")
    return ctx, page, problems


def settle(page):
    for attempt in range(6):
        try:
            page.wait_for_selector("h1")
            page.wait_for_function("document.fonts.status === 'loaded'")
            page.evaluate("1")
            return
        except Exception:
            if attempt == 5:
                raise
            page.wait_for_timeout(600)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", default="http://127.0.0.1:5173")
    ap.add_argument("--only", default="")
    args = ap.parse_args()
    SHOTS.mkdir(exist_ok=True)
    notes = []
    said = []

    with sync_playwright() as p:
        browser = p.chromium.launch()

        for name, w, h, scale in SIZES:
            if args.only.lower() not in name.lower():
                continue
            ctx, page, problems = open_frame(browser, args.base, w, h, scale)
            settle(page)
            page.wait_for_timeout(3200)
            page.screenshot(path=str(SHOTS / f"dev {name} first screen.png"))
            over = page.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
            if over > 0:
                notes.append(f"{name}: {over} px wider than the screen")
            # wake what waits to be seen, then the whole hero and proof
            total = page.evaluate("document.documentElement.scrollHeight")
            y = 0
            while y < total:
                page.evaluate("y => window.scrollTo(0, y)", y)
                page.wait_for_timeout(120)
                y += int(h * 0.8)
            page.evaluate("window.scrollTo(0, 0)")
            page.wait_for_timeout(700)
            page.screenshot(path=str(SHOTS / f"dev {name} full page.png"), full_page=True)
            print("  ", f"dev {name} first screen.png", "and full page")

            if name == "phone 390":
                boxes = page.evaluate(
                    "Array.from(document.querySelectorAll('ol[class*=tray] button')).map(b => { const r = b.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; })"
                )
                small = [b for b in boxes if b[0] < 40 or b[1] < 40]
                tray_h = page.evaluate("Math.round(document.querySelector('ol[class*=tray]').getBoundingClientRect().height)")
                inst_h = page.evaluate("Math.round(document.querySelector('[class*=instrument]').getBoundingClientRect().height)")
                said.append(f"phone tray: {len(boxes)} buttons, smallest {min(boxes)} px, tray {tray_h} px tall, instrument {inst_h} px tall")
                if small:
                    notes.append(f"phone tray: {len(small)} buttons under 40 px: {small[:3]}")
                tray = page.locator("ol[class*=tray]")
                box = tray.bounding_box()
                page.evaluate("y => window.scrollTo(0, y)", max(0, box["y"] - 300))
                page.wait_for_timeout(300)
                box = tray.bounding_box()
                page.screenshot(path=str(SHOTS / "dev phone 390 tray.png"), clip={"x": 0, "y": max(0, box["y"] - 250), "width": w, "height": 380})
                page.evaluate("document.querySelector('ol[class*=tray]').scrollTo({left: 9999})")
                page.wait_for_timeout(500)
                page.screenshot(path=str(SHOTS / "dev phone 390 tray scrolled.png"), clip={"x": 0, "y": max(0, box["y"] - 250), "width": w, "height": 380})
            notes += [f"{name}: {x}" for x in problems]
            ctx.close()

        # the power on sweep: what stands beside the meter while the needle is at full scale
        if args.only.lower() in "sweep":
            for name, w, h, scale in (("desktop 1440", 1440, 900, 1), ("phone 390", 390, 844, 2)):
                ctx, page, problems = open_frame(browser, args.base, w, h, scale)
                settle(page)
                page.wait_for_selector("ol[class*=tray] button")
                frames = []
                for i in range(9):
                    text = page.evaluate(f"({READOUT} ? {READOUT}.innerText : '').replace(/\\s+/g, ' ').trim()")
                    angle = page.evaluate(
                        "(() => { const l = document.querySelectorAll('[class*=layer]'); const m = /rotate\\(([-0-9.]+)deg\\)/.exec(l[l.length - 1].style.transform || ''); return m ? parseFloat(m[1]) : null; })()"
                    )
                    frames.append((angle, text))
                    if i in (1, 3, 8):
                        page.screenshot(path=str(SHOTS / f"dev sweep {name} {i}.png"))
                    page.wait_for_timeout(230)
                # the needle reads value v at angle (v - 50) * 1.2 degrees: above 42 degrees is beyond 85
                high = [f for f in frames if f[0] is not None and f[0] > 42]
                loud = [f for f in high if any(ch.isdigit() for ch in f[1].replace("KarenScore", ""))]
                said.append(f"sweep {name}: {len(high)} frames at full scale, {len(loud)} of them with a number beside the meter; last frame reads: {frames[-1][1][:60]}")
                if loud:
                    notes.append(f"sweep {name}: a number was showing at full scale: {loud[0]}")
                notes += [f"sweep {name}: {x}" for x in problems]
                ctx.close()

        browser.close()

    for line in said:
        print("  ", line)
    if notes:
        print("\nto look at:")
        for n in notes:
            print("  ", n)
        sys.exit(1)
    print("\nnothing to look at")


if __name__ == "__main__":
    main()
