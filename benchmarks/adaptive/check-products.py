from pathlib import Path
from playwright.sync_api import sync_playwright, Error
import json, sys

lab = Path(__file__).parent
runs = lab / (sys.argv[1] if len(sys.argv) > 1 else "runs")


def load(f):
    return json.loads(f.read_text(encoding="utf8"))


cases = {c["id"]: c for c in load(lab / "cases.json") if c.get("file") and c["id"] != "counter"}
prelude = """const q=await import('/queue.mjs'); const row=id=>({id,title:id.toUpperCase()}),reset=()=>q.replace(Array.from('abc',row)),eq=ids=>q.list().map(r=>r.id).join('')===ids; reset();"""
checks = {
    "fix": [
        "q.remove('unknown');return eq('abc')",
        "return q.remove('unknown')===false",
        "return q.remove('b')===true && eq('ac')",
        "return q.removeMany(['missing','a','a'])===1 && eq('bc')",
        "q.replace([]);return q.remove('x')===false && eq('')",
        "return Object.keys(q).sort().join() === 'add,list,remove,removeMany,replace'",
    ],
    "undo": [
        "q.remove('b');q.undo();return eq('abc') && q.list()[1].title==='B'",
        "q.undo();return eq('abc')",
        "q.remove('a');q.remove('missing');q.undo();return eq('abc')",
        "q.remove('b');q.add(row('d'));q.undo();return eq('abcd')",
        "q.remove('a');q.replace([row('x'),row('y')]);q.undo();return eq('xy')",
        "q.remove('a');q.add({id:'a',title:'new'});q.undo();return q.list().length===3 && q.list().filter(r=>r.id==='a').length===1 && q.list().find(r=>r.id==='a').title==='new'",
        "return q.add(row('d'))===true&&q.add(row('d'))===false&&q.remove('b')===true&&q.removeMany(['a','c'])===2&&eq('d')",
        "q.remove('b');q.remove('c');q.undo();if(!eq('ac'))return false;q.undo();return eq('abc')",
        "q.removeMany(['a','c']);q.undo();return eq('abc')",
    ],
}
channel = """async () => {
 const makeChannel=()=>{const listeners={};return {now:1000,serverTime(){return this.now},on(k,f){(listeners[k]??=new Set()).add(f);return ()=>listeners[k].delete(f)},
 emit(k,s){for(const fn of [...(listeners[k]||[])])fn(s)},size(){return Object.values(listeners).reduce((n,x)=>n+x.size,0)},
 snapshot(revision,remaining,paused=false,sentAt=this.now){this.emit('snapshot',{revision,remaining,paused,sentAt})}}};
 globalThis.makeChannel=makeChannel;globalThis.a=makeChannel();globalThis.vals=[];globalThis.render=x=>vals.push(x);globalThis.last=()=>vals.at(-1);
 globalThis.web=(await import('/web.mjs')).mount; globalThis.phone=(await import('/phone.mjs')).mount;
 globalThis.room=(await import('/room.mjs')).showRoom;
}"""


def scenario(page, key):
    page.clock.install()
    page.evaluate(channel)
    e = page.evaluate
    tick = page.clock.run_for
    if key == "ready":
        e('window.node={};window.done=phone(a,node);a.emit("start",{duration:44})')
        tick(1000)
        first = e("node.textContent")
        tick(1000)
        second = e("node.textContent")
        e("done()")
        tick(2000)
        return [
            first == "Kalan süre: 43",
            second == "Kalan süre: 42",
            e("a.size()===0&&node.textContent") == second,
        ], {"labels": [first, second]}
    e("window.done=room(a,render);a.snapshot(10,100,false,990)")
    instant = e("last()")
    tick(1000)
    late = e("last()")
    e("a.now=1010;a.snapshot(11,60,true,1005);a.now+=30")
    tick(3200)
    paused = e("last()")
    e("a.snapshot(9,98,false)")
    tick(1000)
    stale = e("last()")
    e("a.snapshot(12,60,false);a.now+=17")
    tick(1050)
    resume = e("last()")
    e("a.snapshot(13,0,true)")
    tick(1000)
    reset = e("last()")
    e("a.snapshot(14,2,false);a.now+=20")
    tick(3200)
    zero = e("last()")
    e('a.snapshot(15,19,true);a.emit("start",{duration:90})')
    tick(1100)
    duplicate = e("last()")
    e("a.snapshot(16,34,false);done();a.now+=2;window.n=vals.length;a.snapshot(17,89,false)")
    tick(1500)
    disposed = e("a.size()===0&&vals.length===n")
    e(
        'window.b=makeChannel();window.cleanup=room(b,render);b.snapshot(1,37,true);a.emit("start",{duration:27});a.snapshot(20,100,false)'
    )
    tick(1300)
    switched = e("last()")
    e("cleanup()")
    e(
        "window.c=makeChannel();window.t1={};window.t2={};window.end1=phone(c,t1);window.end2=web(c,t2);c.snapshot(5,47,false,995)"
    )
    tick(1050)
    mounts = e("[t1.textContent,t2.textContent]")
    e("end1();end2()")
    return [
        late == 90,
        paused == 60,
        stale == 60,
        resume == 43,
        reset == 0 and zero == 0,
        disposed,
        switched == 37,
        mounts == ["Sayaç: 42"] * 2,
        duplicate == 19,
        instant == 90,
    ], dict(
        instant=instant,
        late=late,
        paused=paused,
        stale=stale,
        resume=resume,
        reset=reset,
        zero=zero,
        duplicate=duplicate,
        disposed=disposed,
        switched=switched,
        mounts=mounts,
    )


def check(browser, k, name, source):
    c = cases[k]
    repo = lab / "fixtures" / c["repo"]
    files = {f.name: f.read_text(encoding="utf8") for f in repo.glob("*.mjs")}
    files[c["file"]] = source
    p = browser.new_page(service_workers="block")
    origin = "https://fixture.test/"
    errors = []

    def route(r):
        uri = r.request.url
        part = uri.removeprefix(origin)
        if uri == origin:
            r.fulfill(status=200, content_type="text/html", body="<!doctype html><meta charset=utf-8>")
        elif part in files:
            r.fulfill(status=200, content_type="text/javascript; charset=utf-8", body=files[part])
        else:
            r.abort()

    p.route("**/*", route)
    p.on("pageerror", lambda exc: errors.append(str(exc)))
    p.goto(origin, wait_until="domcontentloaded")
    labels = c["required"] + c.get("extras", [])
    details = {}
    oks = []
    if k in checks:
        for test in checks[k]:
            try:
                oks.append(p.evaluate("async()=>{" + prelude + test + "}") is True)
            except Error as exc:
                errors.append(str(exc).splitlines()[0])
                oks.append(False)
    else:
        try:
            oks, details = scenario(p, k)
        except Error as exc:
            errors.append(str(exc).splitlines()[0])
            oks = [False] * len(labels)
    p.close()
    verdicts = dict(zip(labels, oks, strict=True))
    n = len(c["required"])
    out = {
        "required": dict(list(verdicts.items())[:n]),
        "extras": dict(list(verdicts.items())[n:]),
        "errors": errors,
        "observations": details,
    }
    print(
        name,
        sum(oks[:n]),
        "/",
        n,
        "extra",
        sum(oks[n:]),
        "misses",
        [i for i, v in enumerate(oks) if not v],
        errors[:1],
    )
    (runs / (name + "-checks.json")).write_text(
        json.dumps(out, indent=2, ensure_ascii=False), encoding="utf8"
    )
    return out


with sync_playwright() as pw:
    b = pw.chromium.launch(headless=True)
    for k, c in cases.items():
        base = check(
            b, k, k + "-untouched", (lab / "fixtures" / c["repo"] / c["file"]).read_text(encoding="utf8")
        )
        assert not all(base["required"].values())
        for v in ["raw", "before", "after"]:
            for i in [1, 2]:
                name = f"{k}-{v}-{i}"
                d = load(runs / (name + "-product.json"))
                check(b, k, name, d["text"])
    b.close()
