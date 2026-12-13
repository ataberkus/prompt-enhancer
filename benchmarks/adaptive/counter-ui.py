from pathlib import Path
from playwright.sync_api import sync_playwright, Error
import json, random, sys, re

lab = Path(__file__).parent
folder = lab / (sys.argv[1] if len(sys.argv) > 1 else "runs")


def read(f):
    return json.loads(f.read_text(encoding="utf8"))


def save(f, obj):
    f.write_text(json.dumps(obj, ensure_ascii=False, indent=2), encoding="utf8")


if not (folder / "key.json").exists():
    fs = [f.name for f in folder.glob("counter-*-product.json")]
    assert len(fs) == 6
    random.SystemRandom().shuffle(fs)
    save(folder / "key.json", dict(zip("ABCDEF", fs)))
site = "https://fixture.test/"
text = "İzmir güzel bugün güzel"
repeat = "Elma elma elma kırmızı.\n\nArmut taze armut."
print(
    "paste", len(text), len(text.replace(" ", "")), "repeat", len(repeat), len(re.sub(r"\s", "", repeat))
)
with sync_playwright() as play:
    b = play.chromium.launch(headless=True)
    for label, filename in read(folder / "key.json").items():
        data = read(folder / filename)
        ext = []
        errors = []
        out = {"external": ext, "errors": errors}

        def route(r):
            if r.request.url == site:
                r.fulfill(status=200, content_type="text/html; charset=utf-8", body=data["text"])
            else:
                ext.append(r.request.url.split("?")[0])
                r.abort()

        p = b.new_page(
            permissions=["clipboard-read", "clipboard-write"],
            locale="tr-TR",
            service_workers="block",
            viewport={"width": 1280, "height": 800},
        )
        p.route("**/*", route)
        p.on("pageerror", lambda e: errors.append(str(e)[:140]))
        p.goto(site, wait_until="domcontentloaded")
        p.set_default_timeout(5000)
        box = p.locator("textarea:visible,[contenteditable=true]:visible").first

        def observe():
            p.wait_for_timeout(300)
            return p.evaluate(
                """()=>{const b=document.querySelector('textarea,[contenteditable=true]'),v=b?.value??b?.innerText??'';return {viewport:innerWidth,scroll:document.documentElement.scrollWidth,clipped:[...document.querySelectorAll('button,textarea')].filter(e=>{const r=e.getBoundingClientRect();return e.offsetWidth>0&&(r.x<-.5||r.right>innerWidth+.5)}).map(e=>e.getAttribute('aria-label')||e.tagName),summary:document.body.innerText.replace(v,'').split(/\\s+/u).filter(Boolean).join(' ').slice(0,1050),characters:v.length,buttons:[...document.querySelectorAll('button,summary')].map(e=>e.getAttribute('aria-label')||e.title||e.innerText).slice(0,30)}}"""
            )

        def pasted(t):
            box.click()
            box.press("Control+a")
            p.evaluate("value=>navigator.clipboard.writeText(value)", t)
            box.press("Control+v")
            return observe()

        out["initial"] = observe()
        try:
            out["paste"] = pasted(text)
            out["spaces"] = pasted("  çilek   erik\t armut  ")
            out["blank"] = pasted("   \n\t   ")
            box.fill("sil")
            box.fill("")
            out["clear"] = observe()
            out["repeat"] = pasted(repeat)
            p.screenshot(path=folder / f"{label}-1280.png", animations="disabled")
            p.set_viewport_size({"width": 360, "height": 600})
            out["mobile"] = pasted(text)
            p.screenshot(path=folder / f"{label}-360.png", animations="disabled")
            p.set_viewport_size({"width": 1280, "height": 800})
            pasted(repeat)
            p.wait_for_timeout(550)
            p.reload(wait_until="load")
            out["reload"] = observe()
            out["persisted"] = box.evaluate("(e,t)=>(e.value??e.innerText)===t", repeat)
            out["long"] = pasted(("yol " * 600).strip())
        except Error as err:
            errors.append(str(err)[:255])
        save(folder / f"{label}-ui.json", out)
        print(
            label,
            "errors",
            errors,
            "resources",
            ext,
            "saved",
            out.get("persisted"),
            "mobile",
            out.get("mobile", {}).get("scroll"),
            "controls",
            out["initial"]["buttons"][:12],
            flush=True,
        )
        p.close()
    b.close()
