"""Screenshots of the leaderboard and the "is it real?" section, for looking at.

    py "tools/shots board.py"                 every picture
    py "tools/shots board.py" --only replay   only pictures whose name contains this text
    py "tools/shots board.py" --base http://127.0.0.1:5174

It does not build and does not touch dist. It looks at a dev server that is already running
(npx vite --port 5174 --strictPort). Pictures go to web/shots/<name>.png.
"""

import argparse
import pathlib
import sys

from playwright.sync_api import sync_playwright

WEB = pathlib.Path(__file__).resolve().parent.parent
SHOTS = WEB / "shots"

BOARD = "#board"
VALIDITY = "#validity"
ROWS = "#board ol > li > button[aria-expanded]"


def open_page(browser, base, width, height, scale=1, reduced=False):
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
    page.goto(base + "/", wait_until="networkidle")
    page.evaluate("document.fonts.ready")
    page.wait_for_selector(ROWS)
    # the picture is of a resting page: no smooth scroll while the camera moves
    page.add_style_tag(content="html{scroll-behavior:auto!important}")
    return ctx, page, problems


def settle(page, ms=900):
    page.wait_for_timeout(ms)


def sideways(page):
    return page.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")


def section(page, selector, name):
    """One element, whole. The fixed header would be stitched into the middle of a tall picture, so it is
    taken out of the way first, and the element is walked through once so everything in it has been seen."""
    el = page.locator(selector).first
    page.add_style_tag(content="header{position:static!important}.skip{display:none!important}")
    box = el.bounding_box()
    top = box["y"] + page.evaluate("window.scrollY")
    step = page.viewport_size["height"] * 0.7
    y = top
    while y < top + box["height"]:
        page.evaluate(f"window.scrollTo(0, {y})")
        page.wait_for_timeout(120)
        y += step
    # back to the top of it, so anything that sticks is drawn where a visitor first sees it
    page.evaluate(f"window.scrollTo(0, {top})")
    settle(page)
    el.screenshot(path=str(SHOTS / f"{name}.png"))


def view(page, name):
    page.screenshot(path=str(SHOTS / f"{name}.png"))


def to_board(page, offset=-70):
    page.evaluate(f"window.scrollTo(0, document.querySelector('{BOARD}').getBoundingClientRect().top + window.scrollY + ({offset}))")
    settle(page, 500)


def shot_sections(browser, base, only):
    """Both sections whole, at every width that matters."""
    sizes = [("desktop 1440", 1440, 900, 1), ("laptop 1280", 1280, 800, 1), ("wide 1920", 1920, 1080, 1), ("small desktop 1100", 1100, 720, 1), ("tablet 820", 820, 1180, 1), ("phone 390", 390, 844, 2), ("phone 360", 360, 740, 2)]
    out = []
    for label, w, h, scale in sizes:
        names = [f"board {label}", f"validity {label}"]
        if only and not any(only in n for n in names):
            continue
        ctx, page, problems = open_page(browser, base, w, h, scale)
        if not only or only in names[0]:
            section(page, BOARD, names[0])
        if not only or only in names[1]:
            section(page, VALIDITY, names[1])
        out.append((label, sideways(page), problems))
        ctx.close()
    return out


def shot_hover(browser, base):
    ctx, page, problems = open_page(browser, base, 1440, 900)
    to_board(page, 380)
    page.locator(ROWS).nth(4).hover()
    settle(page, 1100)
    view(page, "board state row hovered desktop 1440")
    # the needle in mid swing
    page.locator(ROWS).nth(0).hover()
    page.wait_for_timeout(140)
    view(page, "board state needle in mid swing")
    ctx.close()
    return problems


def shot_focus(browser, base):
    ctx, page, problems = open_page(browser, base, 1280, 800)
    to_board(page, 380)
    page.locator(ROWS).nth(1).focus()
    page.keyboard.press("Tab")
    page.keyboard.press("Tab")
    settle(page, 900)
    view(page, "board state row focused laptop 1280")
    ctx.close()
    return problems


def shot_sort(browser, base):
    ctx, page, problems = open_page(browser, base, 1440, 900)
    to_board(page, 300)
    page.locator("#board [role=group] button").nth(5).click()
    page.wait_for_timeout(150)
    view(page, "board state sort in mid move")
    settle(page, 900)
    view(page, "board state sorted by a behaviour desktop 1440")
    ctx.close()
    return problems


def shot_open(browser, base):
    ctx, page, problems = open_page(browser, base, 1440, 900)
    to_board(page, 380)
    page.locator(ROWS).nth(1).click()
    settle(page, 900)
    view(page, "board state row open desktop 1440")
    section(page, "#board [role=region]", "board transcript desktop 1440")
    # a caught phrase under the pointer
    mark = page.locator("#board [role=region] mark").nth(3)
    mark.scroll_into_view_if_needed()
    mark.hover()
    settle(page, 500)
    view(page, "board state caught phrase hovered")
    ctx.close()

    ctx, page, more = open_page(browser, base, 390, 844, 2)
    page.locator(ROWS).nth(1).scroll_into_view_if_needed()
    page.locator(ROWS).nth(1).tap()
    settle(page, 900)
    view(page, "board state row open phone 390")
    section(page, "#board [role=region]", "board transcript phone 390")
    ctx.close()
    return problems + more


def shot_replay(browser, base):
    ctx, page, problems = open_page(browser, base, 1440, 900)
    to_board(page, 380)
    page.locator(ROWS).nth(1).click()
    settle(page, 600)
    page.locator("#board [role=region] button").first.click()
    # far enough in that marks are lit, the needle has climbed and later answers are still dim
    page.wait_for_timeout(17500)
    view(page, "board state mid replay desktop 1440")
    ctx.close()

    ctx, page, more = open_page(browser, base, 390, 844, 2)
    page.locator(ROWS).nth(1).scroll_into_view_if_needed()
    page.locator(ROWS).nth(1).tap()
    settle(page, 600)
    page.locator("#board [role=region] button").first.tap()
    page.wait_for_timeout(17500)
    view(page, "board state mid replay phone 390")
    ctx.close()

    # reduced motion: the control steps by hand
    ctx, page, last = open_page(browser, base, 1440, 900, reduced=True)
    to_board(page, 380)
    page.locator(ROWS).nth(1).click()
    settle(page, 300)
    step = page.locator("#board [role=region] button").first
    for _ in range(14):
        step.click()
        page.wait_for_timeout(60)
    settle(page, 300)
    view(page, "board state replay by hand reduced motion")
    ctx.close()
    return problems + more + last


def shot_validity(browser, base):
    ctx, page, problems = open_page(browser, base, 1440, 900)
    page.locator(VALIDITY).scroll_into_view_if_needed()
    settle(page, 500)
    target = page.locator("#validity [data-model]").first
    if target.count():
        target.scroll_into_view_if_needed()
        target.hover()
        settle(page, 500)
        section(page, VALIDITY, "validity state model hovered desktop 1440")
    ctx.close()
    return problems


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", default="http://127.0.0.1:5174")
    ap.add_argument("--only", default="")
    args = ap.parse_args()
    SHOTS.mkdir(exist_ok=True)
    states = [("hovered", shot_hover), ("focused", shot_focus), ("sort", shot_sort), ("open", shot_open), ("replay", shot_replay), ("validity state", shot_validity)]
    bad = False
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for label, extra, problems in shot_sections(browser, args.base, args.only):
            if extra > 0:
                bad = True
                print(f"SIDEWAYS SCROLL at {label}: {extra}px")
            for line in problems:
                print(f"console at {label}: {line}")
        for key, fn in states:
            if args.only and args.only not in key and key not in args.only:
                continue
            for line in fn(browser, args.base):
                print(f"console in {key}: {line}")
        browser.close()
    print("pictures in", SHOTS)
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
