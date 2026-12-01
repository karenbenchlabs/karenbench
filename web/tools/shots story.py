"""Screenshots of the two story sections, How it works and The research, for looking at.

    py "tools/shots story.py"               the two sections at 1440 and 390 wide, and the states of the demo
    py "tools/shots story.py" --all         also 360, 820, 1100, 1280 and 1920 wide
    py "tools/shots story.py" --only 390    only pictures whose name contains this text
    py "tools/shots story.py" --base http://127.0.0.1:5175

It does not build and does not touch dist. It looks at a dev server that is already running:

    npx vite --port 5175 --strictPort

/api/feed is answered with nothing, so the page never waits on the feed server.
Pictures go to web/shots/story <name>.png. Sideways scroll and console errors are listed at the end.
"""

import argparse
import pathlib
import sys

from playwright.sync_api import sync_playwright

WEB = pathlib.Path(__file__).resolve().parent.parent
SHOTS = WEB / "shots"

SIZES = [
    ("desktop 1440", 1440, 900, 1),
    ("phone 390", 390, 844, 2),
]
MORE = [
    ("phone 360", 360, 740, 2),
    ("tablet 820", 820, 1180, 1),
    ("small desktop 1100", 1100, 720, 1),
    ("laptop 1280", 1280, 800, 1),
    ("wide 1920", 1920, 1080, 1),
]
SECTIONS = [("how", "#how"), ("research", "#research")]


def open_page(browser, base, width, height, scale, reduced=False):
    ctx = browser.new_context(
        viewport={"width": width, "height": height},
        device_scale_factor=scale,
        reduced_motion="reduce" if reduced else "no-preference",
        is_mobile=width < 700,
        has_touch=width < 700,
    )
    page = ctx.new_page()
    problems = []
    page.on("console", lambda m: problems.append(m.text) if m.type == "error" and "Failed to load resource" not in m.text else None)
    page.on("pageerror", lambda e: problems.append(str(e)))
    page.route("**/api/**", lambda route: route.abort())
    page.goto(base + "/")
    page.wait_for_selector("#how")
    page.evaluate("document.fonts.ready")
    return ctx, page, problems


def wake(page):
    """Scroll down the page and back so everything that waits to be seen has been seen."""
    height = page.evaluate("document.documentElement.scrollHeight")
    view = page.viewport_size["height"]
    y = 0
    while y < height:
        page.evaluate("y => window.scrollTo(0, y)", y)
        page.wait_for_timeout(110)
        y += int(view * 0.7)
    page.wait_for_timeout(300)


def overflow(page):
    return page.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")


def shoot(target, name):
    SHOTS.mkdir(exist_ok=True)
    out = SHOTS / f"story {name}.png"
    target.screenshot(path=str(out), animations="allow")
    print("  ", out.name)


def view(page, selector, name, pad=24):
    """The part of the screen around one element, as the reader sees it (floating labels included)."""
    box = page.locator(selector).first.bounding_box()
    size = page.viewport_size
    x = max(0, box["x"] - pad)
    y = max(0, box["y"] - pad)
    clip = {"x": x, "y": y, "width": min(size["width"] - x, box["width"] + 2 * pad), "height": min(size["height"] - y, box["height"] + 2 * pad)}
    SHOTS.mkdir(exist_ok=True)
    out = SHOTS / f"story {name}.png"
    page.screenshot(path=str(out), clip=clip, animations="allow")
    print("  ", out.name)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--all", action="store_true")
    ap.add_argument("--only", default="")
    ap.add_argument("--base", default="http://127.0.0.1:5175")
    args = ap.parse_args()
    want = lambda name: args.only.lower() in name.lower()
    notes = []

    with sync_playwright() as p:
        browser = p.chromium.launch()

        for name, w, h, scale in SIZES + (MORE if args.all else []):
            if not want(name):
                continue
            ctx, page, problems = open_page(browser, args.base, w, h, scale)
            wake(page)
            page.wait_for_timeout(1600)
            # the header follows the scroll and would lie across a tall section: it is put away for these
            page.add_style_tag(content="#root > header, .skip { visibility: hidden !important; }")
            for key, sel in SECTIONS:
                shoot(page.locator(sel), f"{key} {name}")
            if overflow(page) > 0:
                notes.append(f"{name}: page is {overflow(page)} px wider than the screen")
            notes += [f"{name}: {x}" for x in problems]
            ctx.close()

        # the demo: a marked phrase pointed at
        if want("demo hover"):
            ctx, page, problems = open_page(browser, args.base, 1440, 900, 1)
            page.locator("#how").scroll_into_view_if_needed()
            page.locator("#how [role=radiogroup]").scroll_into_view_if_needed()
            page.evaluate("window.scrollBy(0, 140)")
            page.wait_for_timeout(1500)
            page.locator("#how mark[tabindex='0']").nth(1).hover()
            page.wait_for_timeout(450)
            view(page, "#how", "demo hover mark desktop 1440")
            notes += [f"demo hover: {x}" for x in problems]
            ctx.close()

        # the demo: another request chosen, caught while the marks are being drawn, then at rest
        if want("demo request"):
            ctx, page, problems = open_page(browser, args.base, 1440, 900, 1)
            page.locator("#how [role=radiogroup]").scroll_into_view_if_needed()
            page.evaluate("window.scrollBy(0, 140)")
            page.wait_for_timeout(1500)
            page.locator("#how [role=radio]").nth(7).click()
            page.wait_for_timeout(260)
            view(page, "#how", "demo request 8 being marked desktop 1440")
            page.wait_for_timeout(1500)
            view(page, "#how", "demo request 8 desktop 1440")
            # arrow keys move between the requests; the focus ring shows
            page.keyboard.press("ArrowLeft")
            page.keyboard.press("ArrowLeft")
            page.wait_for_timeout(1600)
            view(page, "#how", "demo request 6 by keyboard desktop 1440")
            # a marked phrase reached by keyboard
            page.keyboard.press("Tab")
            page.keyboard.press("Tab")
            page.wait_for_timeout(450)
            view(page, "#how", "demo focus mark desktop 1440")
            notes += [f"demo request: {x}" for x in problems]
            ctx.close()

        # the same on a phone: a request tapped, a marked phrase tapped
        if want("demo phone"):
            ctx, page, problems = open_page(browser, args.base, 390, 844, 2)
            page.locator("#how [role=radiogroup]").scroll_into_view_if_needed()
            page.evaluate("window.scrollBy(0, 260)")
            page.wait_for_timeout(1200)
            page.locator("#how [role=radio]").nth(2).tap()
            page.wait_for_timeout(1500)
            marks = page.locator("#how mark[tabindex='0']")
            marks.first.scroll_into_view_if_needed()
            page.evaluate("window.scrollBy(0, 200)")
            page.wait_for_timeout(300)
            marks.first.tap()
            page.wait_for_timeout(450)
            SHOTS.mkdir(exist_ok=True)
            out = SHOTS / "story demo phone 390 request 3 mark tapped.png"
            page.screenshot(path=str(out), animations="allow")
            print("  ", out.name)
            notes += [f"demo phone: {x}" for x in problems]
            ctx.close()

        # the research table: a behaviour row pointed at, and one reached by keyboard
        if want("research row"):
            ctx, page, problems = open_page(browser, args.base, 1440, 900, 1)
            rows = page.locator("#research [data-row]")
            if rows.count():
                rows.nth(2).scroll_into_view_if_needed()
                page.evaluate("window.scrollBy(0, 160)")
                page.wait_for_timeout(900)
                rows.nth(2).hover()
                page.wait_for_timeout(500)
                view(page, "#research [data-table]", "research row hover desktop 1440")
                page.mouse.move(5, 5)
                rows.nth(3).locator("button").first.focus()
                page.keyboard.press("Shift+Tab")
                page.keyboard.press("Tab")
                page.wait_for_timeout(500)
                view(page, "#research [data-table]", "research row focus desktop 1440")
            notes += [f"research row: {x}" for x in problems]
            ctx.close()

        # reduced motion: everything is simply there
        if want("reduced"):
            ctx, page, problems = open_page(browser, args.base, 1440, 900, 1, reduced=True)
            page.locator("#how [role=radiogroup]").scroll_into_view_if_needed()
            page.evaluate("window.scrollBy(0, 140)")
            page.wait_for_timeout(120)
            page.locator("#how [role=radio]").nth(4).click()
            page.wait_for_timeout(60)
            view(page, "#how", "demo reduced motion at once desktop 1440")
            notes += [f"reduced: {x}" for x in problems]
            ctx.close()

        browser.close()

    if notes:
        print("\nto look at:")
        for n in notes:
            print("  ", n)
    else:
        print("\nno console errors and no sideways scroll")


if __name__ == "__main__":
    sys.exit(main())
