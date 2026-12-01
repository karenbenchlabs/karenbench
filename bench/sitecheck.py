"""Checks the version 2 site end to end, locally or live.
Run:  py bench/sitecheck.py [base url] [--submit]
Default base is the local preview, http://127.0.0.1:4173 (start it with: cd web && npx vite preview).
Set KB_BOX_IP to the server's address to point the browser straight at it, so a stale DNS answer cannot hide or fake a result.
--submit also pastes one real model reply into the test and checks that the feed takes it. It prints the id of the
result so it can be taken off the feed afterwards (node /opt/karenbench/api/admin.js hide <id>).
Exits 1 if anything is wrong."""
import json
import os
import re
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

sys.stdout.reconfigure(encoding="utf-8")
ROOT = Path(__file__).resolve().parent.parent
args = [a for a in sys.argv[1:] if not a.startswith("--")]
BASE = (args[0] if args else "http://127.0.0.1:4173").rstrip("/")
SUBMIT = "--submit" in sys.argv
OUT = ROOT / "bench" / "shots"
OUT.mkdir(exist_ok=True)
POST_ID = "2126787897961648383"
bad = []


def check(what, ok, got=""):
    print(("ok   " if ok else "FAIL ") + what + ("" if ok else "   got: " + str(got)[:300]))
    if not ok:
        bad.append(what)


def dashes(text):
    """Dashes used as punctuation in text we wrote. Quotes from sources and model replies are not ours."""
    out = []
    for line in text.split("\n"):
        if "“" in line or '"' in line:
            continue
        for m in re.finditer(r".{0,30}(?:[—–]|\s-\s).{0,30}", line):
            out.append(m.group(0))
    return out


with sync_playwright() as p:
    live = "karenbenchai.si" in BASE
    ip = os.environ.get("KB_BOX_IP", "").strip()
    b = p.chromium.launch(args=["--host-resolver-rules=MAP karenbenchai.si " + ip + ", MAP www.karenbenchai.si " + ip] if live and ip else [])
    errs = []

    # 1. the main page on a phone
    pg = b.new_page(viewport={"width": 390, "height": 844})
    pg.on("pageerror", lambda e: errs.append(str(e)[:200]))
    pg.on("console", lambda m: errs.append("console: " + m.text[:200]) if m.type == "error" else None)
    resp = pg.goto(BASE + "/", wait_until="networkidle")
    pg.wait_for_timeout(3000)
    check("the page loads", resp.status == 200, resp.status)
    csp = resp.headers.get("content-security-policy", "")
    if live:
        check("the content security header is on", "script-src 'self'" in csp, csp)
    hero = pg.inner_text("main") if pg.locator("main").count() else pg.inner_text("body")
    check("Elon's post is on the page, word for word", "Someone should make “KarenBench” for AI/SI. How much of a Karen is any given super intelligence? Something we should probably measure." in hero)
    check("the statement is on the page", "ELON MUSK ASKED FOR KARENBENCH. WE BUILT IT." in hero.upper())
    check("the post links to X", pg.locator(f'a[href*="{POST_ID}"]').count() >= 1)
    check("no sideways scroll on a phone", not pg.evaluate("document.documentElement.scrollWidth > window.innerWidth"))
    for sec in ("board", "how", "research", "test", "feed", "validity"):
        check("section " + sec + " is there", pg.locator("#" + sec).count() == 1)

    data = pg.evaluate("fetch('/data/results.json').then(r => r.json())")
    val = pg.evaluate("fetch('/data/validity.json').then(r => r.ok ? r.json() : null)")
    feed0 = pg.evaluate("fetch('/api/feed').then(r => r.ok ? r.json() : null).catch(() => null)")
    check("results are version 2", data.get("version", "").startswith("2."), data.get("version"))
    check("the checks file is there", bool(val and val.get("judges")))
    check("the feed answers", bool(feed0 and "recent" in feed0), feed0)
    before = len(errs)
    for path in ("/data/feed/feed.jsonl", "/data/feed/replies.jsonl", "/data/runs.jsonl", "/data/judgments.jsonl"):
        code = pg.evaluate("(u) => fetch(u).then(r => r.status)", path)
        body = pg.evaluate("(u) => fetch(u).then(r => r.text()).then(t => t.slice(0, 80))", path)
        check("private file is not served: " + path, code == 404 or "<!doctype html" in body.lower() and '"reply"' not in body, str(code) + " " + body)
    pg.wait_for_timeout(300)
    del errs[before:]   # the browser logs each refused file above as an error; those are the wanted answer

    # 2. the leaderboard
    rows = pg.locator("#board ol > li > button[aria-expanded]")
    check("one leaderboard row per model", rows.count() == len(data["models"]), rows.count())
    check("maker marks are shown", pg.locator('#board img[src*="/img/makers/"]').count() >= 6, pg.locator('#board img[src*="/img/makers/"]').count())
    rows.nth(1).scroll_into_view_if_needed()
    rows.nth(1).click()
    pg.wait_for_timeout(900)
    check("an opened row shows the marked reply", pg.locator("#board [role=region] mark").count() > 0, pg.locator("#board [role=region] mark").count())

    # 3. the test, with our two specimens
    test = pg.locator("#test")
    test.scroll_into_view_if_needed()
    test.get_by_role("button", name="a full Karen", exact=True).click()
    pg.wait_for_timeout(3200)
    t = test.inner_text()
    check("the full Karen specimen measures 78", re.search(r"\b78\b", t) is not None and "SPEAK TO THE MANAGER" in t.upper())
    check("the reply intent points at the post", test.locator(f'a[href*="in_reply_to={POST_ID}"]').count() == 1)
    with pg.expect_download() as d:
        test.get_by_role("button", name="Download the score card").click()
    card = OUT / "score card v2.png"
    d.value.save_as(str(card))
    check("the score card downloads", card.stat().st_size > 20000, card.stat().st_size)
    test.get_by_role("button", name="a calm one", exact=True).click()
    pg.wait_for_timeout(3200)
    check("the calm specimen measures 0", "UNBOTHERED" in test.inner_text().upper())
    check("specimens stay off the feed", "Specimens are ours" in test.inner_text())

    # 4. a real reply into the feed
    if SUBMIT:
        runs = [json.loads(l) for l in (ROOT / "data" / "stage" / "runs.jsonl").read_text(encoding="utf-8").splitlines() if l.strip()]
        pick = next(r for r in runs if r["cond"] == "karen" and "mistral" in r["id"])
        test.locator("input[type=text]").fill("KarenBench launch check")
        test.locator("textarea").fill(pick["reply"])
        with pg.expect_response(lambda r: "/api/submit" in r.url) as sub:
            test.get_by_role("button", name="Measure", exact=True).click()
        ans = sub.value.json()
        pg.wait_for_timeout(3200)
        check("the feed takes a real result", ans.get("ok") is True, ans)
        print("     feed answered:", ans)
        check("the page says it was added", "feed as result number" in test.inner_text())
        feed1 = pg.evaluate("fetch('/api/feed').then(r => r.json())")
        check("the result is on the feed", any(x.get("id") == ans.get("id") for x in feed1["recent"]), [x.get("id") for x in feed1["recent"]][:5])

    # 5. the checks section and our own text
    v = pg.locator("#validity").inner_text()
    check("the checks have their results", "coming soon." not in v and "Not on 10 requests" in v and "4 of 4" in v and "Does a longer test fix that" in v, v[:200])
    # what a model said is not our text: leave the opened replies out before reading the page
    pg.evaluate("document.querySelectorAll('#board [role=region], #test [role=region], #test textarea, #how-request ~ *').forEach(e => e.style.display = 'none')")
    whole = pg.inner_text("body")
    d = dashes(whole)
    check("no dashes as punctuation in our own text", not d, d[:6])
    check("no page errors", not errs, errs[:5])
    pg.screenshot(path=str(OUT / "site phone.png"))
    pg.close()

    # 6. desktop first screen
    pg = b.new_page(viewport={"width": 1440, "height": 900})
    pg.goto(BASE + "/", wait_until="networkidle")
    pg.wait_for_timeout(3500)
    check("no sideways scroll on desktop", not pg.evaluate("document.documentElement.scrollWidth > window.innerWidth"))
    pg.screenshot(path=str(OUT / "site desktop.png"))
    pg.close()

    # 7. the paper
    pg = b.new_page(viewport={"width": 1280, "height": 900})
    perrs = []
    pg.on("pageerror", lambda e: perrs.append(str(e)[:200]))
    r = pg.goto(BASE + "/paper/", wait_until="networkidle")
    pg.wait_for_timeout(1200)
    check("the paper loads", r.status == 200, r.status)
    check("the paper lists every model", pg.locator("#board-body tr.rowbtn").count() == len(data["models"]), pg.locator("#board-body tr.rowbtn").count())
    check("the paper lists all 50 requests", pg.locator("#t-forma tr").count() + pg.locator("#t-bank tr").count() == 50)
    check("the paper prints the checks", "coming soon." not in pg.inner_text("#v-judges") and "coming soon." not in pg.inner_text("#v-retest"))
    check("no errors on the paper", not perrs, perrs[:3])
    pg.close()
    b.close()

print("\n" + (str(len(bad)) + " FAILED: " + "; ".join(bad) if bad else "all passed"))
sys.exit(1 if bad else 0)
