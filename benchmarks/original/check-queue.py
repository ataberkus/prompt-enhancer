from pathlib import Path
import json
from playwright.sync_api import sync_playwright

root = Path(__file__).parent
results = root / "results"
cases = {c["id"]: c for c in json.loads((root / "cases.json").read_text(encoding="utf-8"))}
checks = {
    "fix": [
        "reset(); q.remove('unknown'); return eq('abc');",
        "reset(); return q.remove('unknown')===false;",
        "reset(); return q.remove('b')===true && eq('ac');",
        "reset(); return q.removeMany(['missing','a','a'])===1 && eq('bc');",
        "q.replace([]); return q.remove('x')===false && eq('');",
        "return Object.keys(q).sort().join() === 'add,list,remove,removeMany,replace';",
    ],
    "undo": [
        "reset(); q.remove('b'); q.undo(); return eq('abc')&&q.list()[1].title==='B';",
        "reset(); q.undo(); return eq('abc');",
        "reset(); q.remove('a'); q.remove('missing'); q.undo(); return eq('abc');",
        "reset(); q.remove('b'); q.add(row('d')); q.undo(); return eq('abcd');",
        "reset(); q.remove('a'); q.replace([row('x'),row('y')]);q.undo(); return eq('xy');",
        "reset(); q.remove('a'); q.add({id:'a',title:'new'});q.undo();return q.list().length===3&&q.list().filter(r=>r.id==='a').length===1&&q.list().find(r=>r.id==='a').title==='new';",
        "reset();return q.add(row('d'))===true&&q.add(row('d'))===false&&q.remove('b')===true&&q.removeMany(['a','c'])===2&&eq('d');",
        "reset();q.remove('b');q.remove('c');q.undo();if(!eq('ac'))return false;q.undo();return eq('abc');",
        "reset();q.removeMany(['a','c']);q.undo();if(eq('abc'))return true;q.undo();return eq('abc');",
    ],
}
prefix = """async () => { const q=await import('/queue.mjs'); const row=id=>({id,title:id.toUpperCase()}),reset=()=>q.replace(Array.from('abc',row)),eq=ids=>q.list().map(r=>r.id).join('')===ids;"""
with sync_playwright() as p:
    b = p.chromium.launch(headless=True)
    for file in sorted(results.glob("*-1-solution.json")):
        data = json.loads(file.read_text(encoding="utf-8"))
        k = data["id"]
        if k not in checks:
            continue

        def route(r):
            url = r.request.url
            if url == "https://fixture.test/":
                r.fulfill(
                    status=200, content_type="text/html", body='<!doctype html><meta charset="utf-8">'
                )
            elif url == "https://fixture.test/queue.mjs":
                r.fulfill(status=200, content_type="text/javascript", body=data["text"])
            else:
                r.abort()

        labels = cases[k]["required"] + cases[k].get("extras", [])
        verdicts = {}
        for test, label in zip(checks[k], labels, strict=True):
            page = b.new_page(service_workers="block")
            page.route("**/*", route)
            page.goto("https://fixture.test/")
            try:
                verdicts[label] = page.evaluate(prefix + test + "}") is True
            except Exception as exc:
                verdicts[label] = False
                print("execution error", file.stem, label, str(exc)[:120])
            page.close()
        req = cases[k]["required"]
        print(
            file.stem,
            sum(verdicts[n] for n in req),
            "/",
            len(req),
            "extra",
            sum(verdicts[n] for n in cases[k].get("extras", [])),
            "missed:",
            [n for n in verdicts if not verdicts[n]],
        )
        (results / file.name.replace("-solution", "-checks")).write_text(
            json.dumps(verdicts, indent=2), encoding="utf-8"
        )
    b.close()
