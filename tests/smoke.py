"""ブラウザで通し確認。実行: uv run --with playwright python tests/smoke.py <画像の保存先>"""

import glob
import http.server
import os
import sys
import threading
from functools import partial
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
OUT = Path(sys.argv[1])
OUT.mkdir(parents=True, exist_ok=True)


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a: object) -> None: ...


srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=str(ROOT)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f"http://127.0.0.1:{srv.server_port}/"
exe = sorted(glob.glob(os.path.expanduser(
    "~/Library/Caches/ms-playwright/chromium_headless_shell-*/*/*headless*shell*")))
errors: list[str] = []

STEP = """() => {
  const q = s => document.querySelector(s), c = e => { e.click(); return true; };
  const m = q('#modal');
  if (!m.hidden) {
    if (q('#modal [data-a=again]')) return 'over';
    const x = q('#modal .choices [data-a=quiz]') || q('#modal [data-a=next]') || q('#modal [data-a=close]');
    if (x) c(x); return 'modal';
  }
  const rec = q('.acts .rec'); if (rec) { c(rec); return 'act'; }
  const lit = [...document.querySelectorAll('.hand .rec')][0];
  if (lit && lit.isConnected) { c(lit); const l2 = q('.hand .rec') || q('.hand .sel'); if (l2) c(l2); return 'tile'; }
  const p = q('.acts .btn'); if (p) { c(p); return 'other'; }
  return 'wait'; }"""

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=exe[-1] if exe else None)
    for name, w, h in [("small", 360, 600), ("phone", 412, 780), ("land", 740, 340), ("pane", 700, 760), ("desk", 1280, 800)]:
        mob = name in ("small", "phone", "land")
        pg = b.new_page(viewport={"width": w, "height": h}, device_scale_factor=1.5, is_mobile=mob, has_touch=mob, service_workers="block")
        pg.on("pageerror", lambda e: errors.append(str(e)))
        pg.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)

        def shot(n: str) -> None:
            pg.screenshot(path=str(OUT / f"{name}-{n}.png"))
            sw = pg.evaluate("document.documentElement.scrollWidth")
            if sw > w:
                errors.append(f"{name}-{n} overflow {sw}")

        pg.goto(URL, wait_until="networkidle")
        shot("home")
        for page in ["lesson", "dojo", "yaku", "table"]:
            pg.goto(URL + "#" + page)
            pg.wait_for_timeout(250)
            shot(page)
        for mode in ["ten", "fu", "machi", "kiru"]:
            pg.goto(URL + "#home")
            pg.goto(URL + "#dojo")
            pg.wait_for_timeout(150)
            pg.click(f"[data-a=dojo][data-v={mode}]")
            pg.wait_for_timeout(100)
            shot("dojo-" + mode)
            for i in range(10):
                if mode == "machi":
                    pg.click("[data-a=dsel]")
                pg.click("[data-a=dans]")
                if i == 0:
                    pg.wait_for_timeout(100)
                    pg.screenshot(path=str(OUT / f"{name}-dojo-{mode}-ans.png"), full_page=True)
                pg.click("[data-a=dnext]")
        for i in range(10):
            pg.goto(URL + "#home")
            pg.goto(URL + "#lesson")
            pg.wait_for_timeout(100)
            pg.click(f"[data-a=lesson][data-v='{i}']")
            for _ in range(12):
                if pg.query_selector("[data-a=lans]") and not pg.query_selector("[data-a=lnext]"):
                    if i == 1:
                        shot("lesson-q")
                    pg.click("[data-a=lans]")
                if not pg.query_selector("[data-a=lnext]"):
                    break
                pg.click("[data-a=lnext]")
        # はじめてガイド・ことば辞典・練習の1局
        pg.goto(URL + "#guide")
        for g in ["basic", "tiles", "screen", "faq", "words"]:
            pg.click(f"[data-a=gp][data-v={g}]")
            shot("guide-" + g)
            pg.screenshot(path=str(OUT / f"{name}-guide-{g}-full.png"), full_page=True)
        pg.fill("#wq", "ふりてん")
        if "フリテン" not in pg.inner_text("#wl") or pg.locator("#wl .word").count() > 8:
            errors.append(name + " word search")
        pg.click("#wl .gl")
        shot("word")
        pg.click("[data-a=wordx]")
        pg.click("[data-a=gp][data-v=basic]")
        pg.click("[data-a=guide]")
        seen: list[str] = []
        for _ in range(600):
            title = pg.evaluate("document.querySelector('#modal').hidden ? '' : document.querySelector('#modal h2')?.textContent || ''")
            if title and title not in seen:
                seen.append(title)
                shot(f"prac-{len(seen)}")
            if "おめでとう" in title:
                pg.screenshot(path=str(OUT / f"{name}-prac-end.png"))
                break
            if len(seen) == 2 and not title and pg.query_selector(".hand .rec") and "help" not in seen:
                shot("prac-turn")
                pg.click("[data-a=help]")
                for h in ["basic", "screen", "faq", "words", "tiles", "now"]:
                    pg.click(f"#modal [data-a=help][data-v={h}]")
                    shot("help-" + h)
                pg.click("#modal [data-a=close]")
                seen.append("help")
            pg.evaluate(STEP)
            pg.wait_for_timeout(60)
        if len(seen) != 7 or "おめでとう" not in seen[-1]:
            errors.append(f"{name} practice {seen}")
        pg.click("#modal [data-a=home]")
        if pg.evaluate("JSON.parse(localStorage.getItem('suzume-mahjong-v1')).save"):
            errors.append(name + " practice left a save")
        pg.goto(URL + "#home")
        pg.wait_for_timeout(150)
        pg.click("[data-a=new]")
        pg.wait_for_timeout(100)
        shot("new")
        pg.click("[data-a=start]")
        pg.wait_for_timeout(4500)
        shot("tip")
        got: dict[str, int] = {}
        pg.evaluate("window.setTimeout = (f => (g, t, ...a) => f(g, Math.min(t, 6), ...a))(window.setTimeout)")
        taken = set()
        for n in range(6000):
            r = pg.evaluate(STEP)
            got[r] = got.get(r, 0) + 1
            for sel, nm in [(".hand .rec", "turn"), (".hand .tag", "danger"), (".acts [data-v*=pon]", "pon"),
                            ("#modal .choices", "quiz"), ("#modal .calc", "result"), ("#modal .big", "win")]:
                if nm not in taken and pg.query_selector(sel):
                    taken.add(nm)
                    shot("play-" + nm)
            if n == 60:
                pg.reload()
                pg.wait_for_timeout(300)
                shot("resumed")
                pg.evaluate("window.setTimeout = (f => (g, t, ...a) => f(g, Math.min(t, 6), ...a))(window.setTimeout)")
            if n in (120, 200, 300):
                pg.evaluate("document.querySelector('#modal').hidden && document.querySelector('[data-a=undo]:not([disabled])')?.click()")
            if r == "over":
                shot("over")
                break
            pg.wait_for_timeout(8)
        print(name, got, "final" if got.get("over") else "NOT FINISHED")
        pg.goto(URL + "#home")
        shot("home2")
    # 圏外: 一度開いたあと、サーバーを止めても開いて対局を始められるか
    ctx = b.new_context(viewport={"width": 412, "height": 780}, is_mobile=True, has_touch=True)
    pg = ctx.new_page()
    pg.goto(URL, wait_until="networkidle")
    pg.evaluate("navigator.serviceWorker.ready.then(() => 1)")
    pg.wait_for_timeout(1500)
    fonts = pg.evaluate("caches.open('suzume-font-v1').then(c => c.keys()).then(k => k.length)")
    srv.shutdown()
    srv.server_close()
    ctx.set_offline(True)
    pg.goto(URL, wait_until="load")
    pg.tap("[data-a=new]")
    pg.tap("[data-a=start]")
    pg.wait_for_timeout(1500)
    pg.screenshot(path=str(OUT / "offline.png"))
    ok = pg.evaluate("document.querySelectorAll('.board').length === 1 && document.fonts.check(\"16px 'Zen Kaku Gothic New'\")")
    print("offline", "OK" if ok else "NG", "fonts", fonts)
    if not ok or not fonts:
        errors.append("offline")
    b.close()
print("errors:", errors[:10] or "none")
sys.exit(bool(errors))
