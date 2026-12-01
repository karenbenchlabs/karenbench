"""Local look at the paper page. Serves web/public itself (or web/dist when it exists and --dist is given) and writes
bench/shots/paper desktop.png and paper phone.png. Also lists any dash used as punctuation in the visible text.
Run: py "bench/shot paper.py" """
import http.server
import re
import sys
import threading
from functools import partial
from pathlib import Path
from playwright.sync_api import sync_playwright

sys.stdout.reconfigure(encoding="utf-8")
ROOT = Path(__file__).resolve().parent.parent
SITE = ROOT / "web" / ("dist" if "--dist" in sys.argv else "public")
OUT = ROOT / "bench" / "shots"
OUT.mkdir(exist_ok=True)


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=str(SITE)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
base = f"http://127.0.0.1:{srv.server_address[1]}/paper/"

with sync_playwright() as p:
    b = p.chromium.launch()
    errs = []
    for name, w, h in (("desktop", 1280, 900), ("phone", 390, 844)):
        pg = b.new_page(viewport={"width": w, "height": h})
        pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.on("console", lambda m: errs.append("console: " + m.text) if m.type == "error" and "validity.json" not in m.text and "404" not in m.text else None)
        pg.goto(base, wait_until="networkidle")
        pg.wait_for_timeout(800)
        pg.screenshot(path=str(OUT / f"paper {name}.png"), full_page=True)
        if name == "desktop":
            text = pg.inner_text("main")
            rows = pg.locator("#board-body tr.rowbtn").count()
            print("sheets:", pg.locator(".sheet").count(), "| board rows:", rows, "| form A rows:", pg.locator("#t-forma tr").count(), "| bank rows:", pg.locator("#t-bank tr").count(), "| facets:", pg.locator("#t-facets tr").count())
            wide = pg.evaluate("document.documentElement.scrollWidth > window.innerWidth")
            print("sideways scroll on desktop:", wide)
            bad = [m.group(0) for m in re.finditer(r".{0,40}(?:[—–]|\s-\s).{0,40}", text)]
            print("dashes used as punctuation:", len(bad))
            for x in bad[:12]:
                print("   ", x.replace("\n", " "))
            if rows:
                pg.locator("#board-body tr.rowbtn").first.click()
                pg.wait_for_timeout(200)
                print("answers in opened row:", pg.locator(".open-row .item").count())
        else:
            print("sideways scroll on phone:", pg.evaluate("document.documentElement.scrollWidth > window.innerWidth"))
        pg.close()
    b.close()
    print("page errors:", errs or "none")
srv.shutdown()
