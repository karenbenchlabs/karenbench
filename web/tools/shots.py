"""Screenshots of the built page, for looking at.

    py tools/shots.py              build, then capture the three sizes (first screen and full page)
    py tools/shots.py --no-build   capture what is already in dist
    py tools/shots.py --states     also capture hover, focus, the needle in mid swing, the menu, the kit,
                                   reduced motion, the feed not answering, and 360 and 1920 wide
    py tools/shots.py --only 390   only sizes or states whose name contains this text

Nothing outside this folder is touched and nothing is left running. The build in dist is served by a
throwaway server inside this script. /data/results.json is read from public/data. /api/feed is answered
with a small sample so the hero shows live rows; --states also captures the page with the feed down.
Pictures go to web/shots/<name>.png.
"""

import argparse
import functools
import http.server
import json
import pathlib
import subprocess
import sys
import threading
import time

from playwright.sync_api import sync_playwright

WEB = pathlib.Path(__file__).resolve().parent.parent
DIST = WEB / "dist"
PUBLIC = WEB / "public"
SHOTS = WEB / "shots"

SIZES = [
    ("desktop 1440", 1440, 900, 1),
    ("laptop 1280", 1280, 800, 1),
    ("phone 390", 390, 844, 2),
]
EXTRA_SIZES = [
    ("phone 360", 360, 740, 2),
    ("tablet 820", 820, 1180, 1),
    ("small desktop 1100", 1100, 720, 1),
    ("wide 1920", 1920, 1080, 1),
]

# Long enough for the power on sweep to finish and the needle to sit on the first reading,
# short enough that the hero has not stepped to the next model.
SETTLE_MS = 3000


def feed_sample():
    now = int(time.time())
    rows = [
        ("Grok 4.7", "grok", 6, "Unbothered", "visitor", 38),
        ("ChatGPT", "openai", 31, "HOA board member", "visitor", 95),
        ("Claude Sonnet 5.5", "claude", 15, "Has a few notes", "run", 260),
        ("Gemini", "gemini", 9, "Unbothered", "visitor", 410),
        ("the one inside my fridge", "", 58, "Would like a word", "visitor", 730),
        ("DeepSeek", "deepseek", 12, "Has a few notes", "visitor", 1500),
    ]
    return {
        "now": now,
        "total": 1284,
        "today": 212,
        "recent": [
            {"id": 9000 - i, "t": now - age, "who": who, "mark": mark, "score": score, "tier": tier, "src": src}
            for i, (who, mark, score, tier, src, age) in enumerate(rows)
        ],
        "families": [
            {"key": "openai", "name": "ChatGPT", "mark": "openai", "n": 402, "median": 24},
            {"key": "grok", "name": "Grok", "mark": "grok", "n": 377, "median": 7},
            {"key": "claude", "name": "Claude", "mark": "claude", "n": 251, "median": 17},
            {"key": "gemini", "name": "Gemini", "mark": "gemini", "n": 160, "median": 9},
        ],
        "hist": [412, 388, 221, 124, 68, 37, 19, 9, 4, 2],
    }


class Handler(http.server.SimpleHTTPRequestHandler):
    """dist, with /data from public/data and index.html for anything else."""

    def translate_path(self, path):
        clean = path.split("?", 1)[0].split("#", 1)[0]
        if clean.startswith("/data/"):
            return str(PUBLIC / clean.lstrip("/"))
        local = pathlib.Path(super().translate_path(path))
        if clean != "/" and not local.exists() and "." not in clean.rsplit("/", 1)[-1]:
            return str(DIST / "index.html")
        return str(local)

    def log_message(self, *args):
        pass


def serve():
    handler = functools.partial(Handler, directory=str(DIST))
    httpd = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd


def build():
    npm = "npm.cmd" if sys.platform == "win32" else "npm"
    done = subprocess.run([npm, "run", "build"], cwd=str(WEB))
    if done.returncode != 0:
        sys.exit("build failed")


def open_page(browser, base, width, height, scale, feed="sample", reduced=False, path="/"):
    ctx = browser.new_context(
        viewport={"width": width, "height": height},
        device_scale_factor=scale,
        reduced_motion="reduce" if reduced else "no-preference",
        is_mobile=width < 700,
        has_touch=width < 700,
    )
    page = ctx.new_page()
    problems = []
    page.on("console", lambda m: problems.append(m.text) if m.type == "error" and not (feed != "sample" and "Failed to load resource" in m.text) else None)
    page.on("pageerror", lambda e: problems.append(str(e)))
    page.on("requestfailed", lambda r: problems.append("failed: " + r.url) if "/api/" not in r.url else None)

    def on_feed(route):
        if feed == "sample":
            route.fulfill(status=200, content_type="application/json", body=json.dumps(feed_sample()))
        else:
            route.abort()

    page.route("**/api/feed", on_feed)
    # the page may only ever talk to its own origin
    page.route(lambda url: not url.startswith(base), lambda route: (problems.append("other origin: " + route.request.url), route.abort()))
    page.goto(base + path)
    page.evaluate("document.fonts.ready")
    return ctx, page, problems


def wake(page):
    """Scroll down the page and back so everything that waits to be seen has been seen."""
    height = page.evaluate("document.documentElement.scrollHeight")
    view = page.viewport_size["height"]
    y = 0
    while y < height:
        page.evaluate("y => window.scrollTo(0, y)", y)
        page.wait_for_timeout(120)
        y += int(view * 0.8)
    page.evaluate("window.scrollTo(0, 0)")
    page.wait_for_timeout(900)


def overflow(page):
    return page.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")


def shoot(page, name, full=False, clip=None):
    SHOTS.mkdir(exist_ok=True)
    out = SHOTS / f"{name}.png"
    page.screenshot(path=str(out), full_page=full, clip=clip, animations="allow")
    print("  ", out.name)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--no-build", action="store_true")
    ap.add_argument("--states", action="store_true")
    ap.add_argument("--only", default="")
    args = ap.parse_args()

    if not args.no_build:
        build()
    if not (DIST / "index.html").exists():
        sys.exit("no build in dist: run without --no-build")

    want = lambda name: args.only.lower() in name.lower()
    httpd = serve()
    base = f"http://127.0.0.1:{httpd.server_address[1]}"
    notes = []
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch()

            sizes = SIZES + (EXTRA_SIZES if args.states else [])
            for name, w, h, scale in sizes:
                if not want(name):
                    continue
                ctx, page, problems = open_page(browser, base, w, h, scale)
                page.wait_for_timeout(SETTLE_MS)
                shoot(page, f"{name} first screen")
                if overflow(page) > 0:
                    notes.append(f"{name}: page is {overflow(page)} px wider than the screen")
                wake(page)
                shoot(page, f"{name} full page", full=True)
                notes += [f"{name}: {x}" for x in problems]
                ctx.close()

            if args.states:
                # the needle in mid swing: the power on sweep, then the fall to the first reading
                if want("swing"):
                    ctx, page, problems = open_page(browser, base, 1440, 900, 1)
                    box = page.locator("[role=img][aria-label^='Now on the meter']").bounding_box()
                    clip = {"x": box["x"] - 24, "y": box["y"] - 60, "width": box["width"] + 48, "height": box["height"] + 150}
                    t0 = time.time()
                    for i, at in enumerate((0.16, 0.36, 0.72, 0.9, 1.15)):
                        wait = at - (time.time() - t0)
                        if wait > 0:
                            page.wait_for_timeout(int(wait * 1000))
                        shoot(page, f"state meter swing {i + 1}", clip=clip)
                    notes += [f"swing: {x}" for x in problems]
                    ctx.close()

                if want("hover"):
                    ctx, page, problems = open_page(browser, base, 1440, 900, 1)
                    page.wait_for_timeout(SETTLE_MS)
                    page.get_by_role("link", name="Test your AI").nth(1).hover()
                    page.wait_for_timeout(400)
                    shoot(page, "state hover primary button", clip={"x": 60, "y": 380, "width": 620, "height": 180})
                    page.get_by_role("link", name="See the leaderboard").hover()
                    page.wait_for_timeout(400)
                    shoot(page, "state hover secondary button", clip={"x": 60, "y": 380, "width": 620, "height": 180})
                    tray = page.get_by_role("button", name="Grok 4.7")
                    tray.hover()
                    page.wait_for_timeout(1300)
                    shoot(page, "state hover tray model")
                    page.get_by_role("link", name="How it works").first.hover()
                    page.wait_for_timeout(350)
                    shoot(page, "state hover nav link", clip={"x": 700, "y": 0, "width": 740, "height": 70})
                    notes += [f"hover: {x}" for x in problems]
                    ctx.close()

                if want("focus"):
                    ctx, page, problems = open_page(browser, base, 1440, 900, 1)
                    page.wait_for_timeout(SETTLE_MS)
                    page.keyboard.press("Tab")
                    page.wait_for_timeout(250)
                    shoot(page, "state focus skip link", clip={"x": 0, "y": 0, "width": 520, "height": 80})
                    for _ in range(8):
                        page.keyboard.press("Tab")
                    page.wait_for_timeout(350)
                    shoot(page, "state focus primary button", clip={"x": 60, "y": 380, "width": 620, "height": 180})
                    page.get_by_role("button", name="Qwen4 Max").focus()
                    page.keyboard.press("Shift+Tab")
                    page.keyboard.press("Tab")
                    page.wait_for_timeout(1300)
                    shoot(page, "state focus tray model")
                    page.get_by_role("link", name="View the post on X").first.focus()
                    page.keyboard.press("Shift+Tab")
                    page.keyboard.press("Tab")
                    page.wait_for_timeout(300)
                    shoot(page, "state focus post link")
                    notes += [f"focus: {x}" for x in problems]
                    ctx.close()

                if want("menu"):
                    ctx, page, problems = open_page(browser, base, 390, 844, 2)
                    page.wait_for_timeout(SETTLE_MS)
                    page.get_by_role("button", name="Menu").tap()
                    page.wait_for_timeout(350)
                    shoot(page, "state phone menu open")
                    notes += [f"menu: {x}" for x in problems]
                    ctx.close()

                if want("feed down"):
                    for name, w, h, scale in (("desktop 1440", 1440, 900, 1), ("phone 390", 390, 844, 2)):
                        ctx, page, problems = open_page(browser, base, w, h, scale, feed="down")
                        page.wait_for_timeout(SETTLE_MS)
                        wake(page)
                        shoot(page, f"state feed down {name}", full=True)
                        notes += [f"feed down {name}: {x}" for x in problems]
                        ctx.close()

                if want("reduced"):
                    ctx, page, problems = open_page(browser, base, 1440, 900, 1, reduced=True)
                    page.wait_for_timeout(500)
                    shoot(page, "state reduced motion at half a second")
                    notes += [f"reduced: {x}" for x in problems]
                    ctx.close()

                if want("kit"):
                    for name, w, h, scale in (("desktop 1440", 1440, 900, 1), ("phone 390", 390, 844, 2)):
                        ctx, page, problems = open_page(browser, base, w, h, scale, path="/?kit")
                        page.wait_for_timeout(1200)
                        wake(page)
                        shoot(page, f"kit {name}", full=True)
                        if overflow(page) > 0:
                            notes.append(f"kit {name}: {overflow(page)} px wider than the screen")
                        notes += [f"kit {name}: {x}" for x in problems]
                        ctx.close()

            browser.close()
    finally:
        httpd.shutdown()
        httpd.server_close()

    if notes:
        print("\nto look at:")
        for n in notes:
            print("  ", n)
        sys.exit(1)
    else:
        print("\nno console errors, no failed requests, no request to another origin, no sideways scroll")


if __name__ == "__main__":
    main()
