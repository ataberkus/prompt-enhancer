from pathlib import Path
import json, re
from playwright.sync_api import sync_playwright

folder = Path(__file__).parent / "final"
site = "https://fixture.test/"


def get(f):
    return json.loads((folder / f).read_text(encoding="utf8"))


with sync_playwright() as runner:
    b = runner.chromium.launch(headless=True)
    for label, file in get("key.json").items():
        p = b.new_page(viewport={"width": 360, "height": 600}, service_workers="block", locale="tr-TR")
        p.route(
            "**/*",
            lambda r: (
                r.fulfill(status=200, body=get(file)["text"], content_type="text/html; charset=utf-8")
                if r.request.url == site
                else r.abort()
            ),
        )
        p.on("dialog", lambda d: d.accept())
        p.goto(site, wait_until="domcontentloaded")
        text = p.locator("textarea:visible,[contenteditable=true]:visible").first

        def body():
            return " ".join(p.locator("body").inner_text().split())

        text.fill("İstanbul istanbul IŞIK ışık Ankara'ya Türkiye’nin sözcük-oyunu !!!")
        p.wait_for_timeout(320)
        report = {"turkish": body()}
        goal = p.locator("input[type=number]:visible")
        if goal.count():
            goal.first.fill("10")
            p.wait_for_timeout(250)
            report["goal"] = body()
        p.get_by_role("button", name=re.compile("Temizle")).first.click()
        p.wait_for_timeout(250)
        report["cleared"] = text.input_value() == ""
        undo = p.get_by_role("button", name=re.compile("geri al", re.I))
        if undo.count():
            undo.first.click()
            p.wait_for_timeout(250)
            report["undo"] = (
                text.input_value()
                == "İstanbul istanbul IŞIK ışık Ankara'ya Türkiye’nin sözcük-oyunu !!!"
            )
        print(
            label,
            "turkish",
            report["turkish"][:580],
            "goal diff",
            " ".join(w for w in report.get("goal", "").split() if w not in report["turkish"].split()),
            "cleared",
            report["cleared"],
            "undo",
            report.get("undo"),
        )
        (folder / f"{label}-features.json").write_text(
            json.dumps(report, ensure_ascii=False, indent=2), encoding="utf8"
        )
        p.close()
    b.close()
