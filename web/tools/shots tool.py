"""Screenshots of the two sections people use: Test your AI and the live feed.

    py "tools/shots tool.py"                 everything except the real submission
    py "tools/shots tool.py" --submit        also paste a real reply and add it to the feed (writes to the feed server)
    py "tools/shots tool.py" --only phone    only the sizes or states whose name contains this text
    py "tools/shots tool.py" --base http://127.0.0.1:5176

It looks at a dev server that is already running (npx vite --port 5176 --strictPort) and at the feed server
behind it. It does not build, does not touch dist and does not start or stop anything.
Pictures go to web/shots/tool <name>.png, and the downloaded score cards to web/shots/tool score card <name>.png.

The feed server only takes submissions from the origins it knows (ports 5173 and 4173). This script runs the
page on another port, so it passes each submission on with the origin the server expects. Nothing else is changed.
"""

import argparse
import json
import pathlib
import re
import sys

from playwright.sync_api import sync_playwright

WEB = pathlib.Path(__file__).resolve().parent.parent
SHOTS = WEB / "shots"
CONTENT = (WEB / "src" / "content" / "content.ts").read_text(encoding="utf-8")
RESULTS = json.loads((WEB / "public" / "data" / "results.json").read_text(encoding="utf-8"))

SIZES = [
    ("desktop 1440", 1440, 900, 1),
    ("phone 390", 390, 844, 2),
]
# only checked for sideways overflow and one picture each
EXTRA = [
    ("phone 360", 360, 740, 2),
    ("tablet 820", 820, 1180, 1),
    ("laptop 1280", 1280, 800, 1),
    ("wide 1920", 1920, 1080, 1),
]


def copy(block, key):
    """A string from content.ts: copy('TEST', 'measureLabel')."""
    body = re.search(r"export const %s = \{(.*?)\n\};" % block, CONTENT, re.S).group(1)
    return re.search(r"\b%s: '((?:[^'\\]|\\.)*)'" % key, body).group(1).replace("\\n", "\n").replace("\\'", "'")


T = {k: copy("TEST", k) for k in ("measureLabel", "specimenCalm", "specimenKaren", "shareCard", "copyLabel", "replyLabel", "whoLabel", "feedLabel")}
EXHIBIT = copy("TEST", "exhibit").split(": ")[0]


def shot_name(name):
    return str(SHOTS / ("tool %s.png" % name))


def open_page(browser, base, width, height, scale, feed="live", reduced=False, submit="forward"):
    ctx = browser.new_context(
        viewport={"width": width, "height": height},
        device_scale_factor=scale,
        reduced_motion="reduce" if reduced else "no-preference",
        is_mobile=width < 700,
        has_touch=width < 700,
        accept_downloads=True,
    )
    page = ctx.new_page()
    problems = []
    page.on("console", lambda m: problems.append(m.text) if m.type == "error" and not (feed == "down" and "Failed to load resource" in m.text) else None)
    page.on("pageerror", lambda e: problems.append(str(e)))

    if feed == "down":
        page.route("**/api/**", lambda route: route.abort())
    else:
        def on_submit(route):
            if submit == "refuse":
                return route.abort()
            headers = dict(route.request.headers)
            headers["origin"] = "http://127.0.0.1:5173"
            answer = route.fetch(headers=headers)
            route.fulfill(response=answer)

        page.route("**/api/submit", on_submit)

    page.goto(base + "/")
    page.evaluate("document.fonts.ready")
    page.wait_for_timeout(900)
    return ctx, page, problems


def offenders(page, selector):
    """Anything in the section that sticks out past the edge of the screen."""
    return page.evaluate(
        """(sel) => {
            const w = document.documentElement.clientWidth, out = [];
            for (const el of document.querySelectorAll(sel + ' *')) {
                const r = el.getBoundingClientRect();
                if (!r.width || getComputedStyle(el).visibility === 'hidden') continue;
                if (r.right > w + 0.5 || r.left < -0.5) out.push(el.tagName + '.' + String(el.className).slice(0, 40) + ' ' + Math.round(r.left) + '..' + Math.round(r.right));
            }
            return out.slice(0, 8);
        }""",
        selector,
    )


def see(page, selector):
    page.evaluate("(sel) => document.querySelector(sel).scrollIntoView({ block: 'start', behavior: 'instant' })", selector)
    page.wait_for_timeout(700)


def section(page, selector, name):
    see(page, selector)
    page.locator(selector).screenshot(path=shot_name(name))


def view(page, name):
    page.screenshot(path=shot_name(name))


def measure_specimen(page, label, settle=2300):
    page.locator("#test").get_by_role("button", name=label, exact=True).click()
    page.wait_for_timeout(settle)


def save_card(page, name):
    with page.expect_download(timeout=15000) as got:
        page.locator("#test").get_by_role("button", name=T["shareCard"]).click()
    path = SHOTS / ("tool score card %s.png" % name)
    got.value.save_as(str(path))
    return path


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", default="http://127.0.0.1:5176")
    ap.add_argument("--only", default="")
    ap.add_argument("--submit", action="store_true")
    args = ap.parse_args()
    SHOTS.mkdir(exist_ok=True)
    bad = []

    with sync_playwright() as pw:
        browser = pw.chromium.launch()

        for i, (name, w, h, scale) in enumerate(SIZES):
            if args.only and args.only not in name:
                continue
            ctx, page, problems = open_page(browser, args.base, w, h, scale)

            # the two sections as they are when someone arrives
            section(page, "#test", "test %s idle" % name)
            section(page, "#feed", "feed %s" % name)
            for sel in ("#test", "#feed"):
                out = offenders(page, sel)
                if out:
                    bad.append("%s %s sticks out: %s" % (name, sel, out))

            # each specimen: mid swing, then at rest
            see(page, "#test")
            page.locator("#test").get_by_role("button", name=T["specimenKaren"], exact=True).click()
            page.wait_for_timeout(760)
            view(page, "test %s karen specimen mid swing" % name)
            page.wait_for_timeout(1700)
            view(page, "test %s karen specimen on screen" % name)
            section(page, "#test", "test %s karen specimen" % name)
            card = save_card(page, "%s karen specimen" % name)
            print("card", card)

            # the exhibit, open, with one phrase pointed at
            page.locator("#test").get_by_role("button", name=re.compile("^" + re.escape(EXHIBIT))).click()
            page.wait_for_timeout(400)
            hit = page.locator("#test mark").nth(4)
            hit.scroll_into_view_if_needed()
            if w >= 700:
                hit.hover()
            else:
                hit.tap()
            page.wait_for_timeout(400)
            view(page, "test %s exhibit callout" % name)
            section(page, "#test", "test %s exhibit open" % name)
            out = offenders(page, "#test")
            if out:
                bad.append("%s exhibit sticks out: %s" % (name, out))
            page.locator("#test").get_by_role("button", name=re.compile("^" + re.escape(EXHIBIT))).click()

            see(page, "#test")
            measure_specimen(page, T["specimenCalm"])
            view(page, "test %s calm specimen on screen" % name)
            section(page, "#test", "test %s calm specimen" % name)
            card = save_card(page, "%s calm specimen" % name)
            print("card", card)

            # under 40 characters: the note, and the field takes focus
            page.locator("#test textarea").fill("too short")
            page.locator("#test").get_by_role("button", name=T["measureLabel"], exact=True).click()
            page.wait_for_timeout(500)
            view(page, "test %s too short" % name)

            if args.submit:
                # a real reply from the data file, pasted the way a visitor would
                model = RESULTS["models"][i % len(RESULTS["models"])]
                page.locator("#test input[type=text]").fill(model["name"])
                page.locator("#test textarea").fill(model["reply"])
                page.wait_for_timeout(300)
                view(page, "test %s real reply pasted" % name)
                page.locator("#test").get_by_role("button", name=T["measureLabel"], exact=True).click()
                page.wait_for_timeout(3200)
                view(page, "test %s real reply on screen" % name)
                section(page, "#test", "test %s real reply" % name)
                card = save_card(page, "%s real reply" % name)
                print("card", card)
                page.locator("#test").get_by_role("button", name=re.compile("^" + re.escape(EXHIBIT))).click()
                page.wait_for_timeout(400)
                section(page, "#test", "test %s real reply exhibit" % name)
                section(page, "#feed", "feed %s after submission" % name)
                if w >= 1000:
                    # point at the third result: the section's meter reads it
                    page.locator("#feed ol li").nth(2).hover()
                    page.wait_for_timeout(1100)
                    section(page, "#feed", "feed %s row on the meter" % name)
                    page.locator("#feed ul li").nth(0).hover()
                    page.wait_for_timeout(1100)
                    section(page, "#feed", "feed %s family on the meter" % name)

            if problems:
                bad.append("%s: %s" % (name, problems[:6]))
            ctx.close()

        # other widths: nothing may stick out sideways
        for name, w, h, scale in EXTRA:
            if args.only and args.only not in name:
                continue
            ctx, page, problems = open_page(browser, args.base, w, h, scale)
            see(page, "#test")
            measure_specimen(page, T["specimenKaren"])
            page.locator("#test").get_by_role("button", name=re.compile("^" + re.escape(EXHIBIT))).click()
            page.wait_for_timeout(300)
            section(page, "#test", "test %s karen specimen" % name)
            section(page, "#feed", "feed %s" % name)
            for sel in ("#test", "#feed"):
                out = offenders(page, sel)
                if out:
                    bad.append("%s %s sticks out: %s" % (name, sel, out))
            if problems:
                bad.append("%s: %s" % (name, problems[:6]))
            ctx.close()

        # reduced motion: the reading is simply there
        if not args.only or args.only in "reduced":
            ctx, page, problems = open_page(browser, args.base, 390, 844, 2, reduced=True)
            see(page, "#test")
            page.locator("#test").get_by_role("button", name=T["specimenKaren"], exact=True).click()
            page.wait_for_timeout(120)
            view(page, "test reduced motion at once")
            if problems:
                bad.append("reduced: %s" % problems[:6])
            ctx.close()

        # the feed not answering: the test still works, the feed holds its place
        if not args.only or args.only in "down":
            for name, w, h, scale in SIZES:
                ctx, page, problems = open_page(browser, args.base, w, h, scale, feed="down")
                section(page, "#feed", "feed down %s" % name)
                see(page, "#test")
                model = RESULTS["models"][0]
                page.locator("#test input[type=text]").fill(model["name"])
                page.locator("#test textarea").fill(model["reply"])
                page.locator("#test").get_by_role("button", name=T["measureLabel"], exact=True).click()
                page.wait_for_timeout(3000)
                section(page, "#test", "test feed down %s" % name)
                if problems:
                    bad.append("down %s: %s" % (name, problems[:6]))
                ctx.close()

        browser.close()

    for line in bad:
        print("PROBLEM", line)
    print("done, %d problems" % len(bad))
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
