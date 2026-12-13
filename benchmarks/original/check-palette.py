from pathlib import Path
import json, re
from playwright.sync_api import sync_playwright, Error

lab = Path(__file__).parent
folder = lab / "results"
case = next(
    x for x in json.loads((lab / "cases.json").read_text(encoding="utf8")) if x["id"] == "palette"
)
labels = json.loads((folder / "labels.json").read_text())
labels["U"] = "palette-final-1-solution.json"
url = "https://palette.test/"
HEX = r"#[0-9a-fA-F]{6}"
# UI locators from the four anonymous renders. All data comes from actual controls.
ui = {
    "X": (
        "#g",
        "button.hex",
        "[data-a=lock]",
        "button.hex",
        "#u",
        "[data-a=edit]",
        "input.hex",
        ["#ex", "[data-ex=hex]"],
    ),
    "Y": (
        "#gen",
        "button.hex",
        "[data-a=lock]",
        "button.hex",
        "#un",
        "[data-a=edit]",
        "input.ed:visible",
        ["[data-t=exp]", '[data-tab="2"]', "[data-ca]"],
    ),
    "Z": ("#gen", "main input", "[data-a=k]", "[data-a=c]", "#undo", None, "main input", ["#hex"]),
    "U": (
        "#generate",
        "button.hex",
        "[data-action=lock]",
        "button.hex",
        "#undo",
        "[data-action=edit]",
        "input.hex-input",
        ["summary", "[data-export=hex]"],
    ),
}


def ratios(h):
    v = [int(h[i : i + 2], 16) / 255 for i in (1, 3, 5)]
    L = sum(
        k * (x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4)
        for x, k in zip(v, (0.2126, 0.7152, 0.0722))
    )
    return [1.05 / (L + 0.05), (L + 0.05) / 0.05]


def check(browser, label, filename):
    data = json.loads((folder / filename).read_text(encoding="utf8"))
    gen, col, lock, copy, undo, edit, entry, export = ui[label]
    ctx = browser.new_context(
        service_workers="block",
        locale="tr-TR",
        permissions=["clipboard-read", "clipboard-write"],
        viewport={"width": 1280, "height": 800},
    )
    p = ctx.new_page()
    p.set_default_timeout(2200)
    remote = []
    errors = []
    details = {}

    def route(r):
        if r.request.url.split("#")[0] == url:
            r.fulfill(status=200, content_type="text/html; charset=utf-8", body=data["text"])
        else:
            remote.append(r.request.url.split("?")[0])
            r.abort()

    p.route("**/*", route)
    p.on("pageerror", lambda exc: errors.append(str(exc)))
    p.goto(url, wait_until="load", timeout=10000)
    loc = p.locator

    def colors():
        return loc(col).evaluate_all("els=>els.map(e=>(e.value||e.textContent).trim().toUpperCase())")

    def clipboard(expected):
        try:
            p.wait_for_function(
                "async ([want,single])=>{const t=(await navigator.clipboard.readText()).toUpperCase().trim();return single?t===want[0]:JSON.stringify(t.match(/#[0-9A-F]{6}/g))===JSON.stringify(want)}",
                arg=[expected, len(expected) == 1],
                timeout=1300,
            )
            return True
        except Error as e:
            details.setdefault("copy_issues", []).append(str(e)[:100])
            return False

    def geometry():
        return p.evaluate(
            """()=>{const header=document.querySelector('header');const ctrls=[...document.querySelectorAll('header button,header select,header summary')].filter(e=>e.offsetWidth&&e.offsetHeight);return {viewport:innerWidth,page:document.documentElement.scrollWidth,toolbar:header.scrollWidth,toolbar_box:header.clientWidth,clipped:ctrls.filter(e=>{const b=e.getBoundingClientRect();return b.x<-.5||b.right>innerWidth+.5}).map(e=>e.getAttribute('aria-label')||e.textContent.trim())}}"""
        )

    def main_cycle(mobile):
        before = colors()
        geom = geometry()
        clean = (
            len(before) >= 2
            and len(before) == len(set(before))
            and all(re.fullmatch(HEX, h) for h in before)
        )
        loc(lock).first.click()
        loc(gen).click()
        after = colors()
        changed = len(before) == len(after) and all(b != a for a, b in zip(before[1:], after[1:]))
        preserved = before[0] == after[0]
        loc(copy).last.click()
        copied = clipboard([after[-1]])
        loc(lock).first.click()
        loc(gen).click()
        end = colors()
        unlocked = end[0] != after[0]
        issues = []
        if geom["page"] > geom["viewport"] or geom["clipped"]:
            issues.append("horizontal overflow")
        details["mobile" if mobile else "desktop"] = dict(
            geom=geom,
            valid=clean,
            changed=changed,
            preserved=preserved,
            copied=copied,
            unlocked=unlocked,
            issues=issues,
            before=before,
            locked=after,
            unlocked_values=end,
        )
        return [clean, changed, preserved, unlocked, copied, not issues]

    desk = main_cycle(False)
    p.set_viewport_size({"width": 360, "height": 600})
    p.reload(wait_until="load")
    mobile = main_cycle(True)
    p.set_viewport_size({"width": 1280, "height": 800})
    p.reload(wait_until="load")
    checkpoint = colors()
    loc(gen).click()
    nextcolors = colors()
    loc(undo).click()
    restored = checkpoint != nextcolors and colors() == checkpoint
    if edit:
        loc(edit).first.click()
    field = loc(entry).first
    field.fill("#185298")
    field.press("Enter")
    edited = colors()[0] == "#185298"
    now = colors()
    for selector in export:
        loc(selector).first.click()
    exported = clipboard(now)
    p.keyboard.press("Escape")
    p.reload(wait_until="load")
    reloaded = colors() == now
    p.goto(url, wait_until="load")
    reopened = colors() == now
    details["last_palette"] = {"reload": reloaded, "fresh_visit": reopened}
    if label == "X":
        save = colors()
        loc("#sv").click()
        loc(gen).click()
        different = colors() != save
        p.reload(wait_until="load")
        loc("#ls").click()
        loc("[data-ld]").first.click()
        library = different and colors() == save
        details["saved_library"] = library
    else:
        library = False
    current = colors()
    if label in ("X", "Y"):
        values = loc("main section span.sm" if label == "X" else "main .ct").all_inner_texts()
        read = [[float(n) for n in re.findall(r"\d+\.\d+", v)] for v in values]
        accessible = len(read) == len(current) and all(
            len(pair) == 2 and all(abs(a - b) <= 0.06 for a, b in zip(pair, ratios(h)))
            for pair, h in zip(read, current)
        )
        details["contrast"] = {
            "shown": values,
            "expected": [[round(v, 1) for v in ratios(h)] for h in current],
        }
    else:
        accessible = False
    core = [a and b for a, b in zip(desk, mobile)] + [
        not remote and not loc("script[src],link[rel=stylesheet][href]").count()
    ]
    extras = [restored, edited, exported, library or (reloaded and reopened), accessible]
    details.update(errors=errors, external=remote)
    out = {
        "required": dict(zip(case["required"], core)),
        "extras": dict(zip(case["extras"], extras)),
        "observations": details,
    }
    (folder / filename.replace(".json", "-checks.json")).write_text(
        json.dumps(out, ensure_ascii=False, indent=2), encoding="utf8"
    )
    print(
        label,
        data["version"],
        sum(core),
        "of",
        len(core),
        "extras",
        sum(extras),
        "of",
        len(extras),
        "missed",
        [k for k, v in {**out["required"], **out["extras"]}.items() if not v],
        "mobile",
        details["mobile"]["geom"],
        "persistence",
        details["last_palette"],
        "errors",
        errors,
    )
    if label in ("X", "Y") and not accessible:
        print("contrast:", details["contrast"])
    ctx.close()


with sync_playwright() as pw:
    b = pw.chromium.launch(headless=True)
    for k, f in labels.items():
        check(b, k, f)
    b.close()
