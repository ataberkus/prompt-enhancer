"""Optional Windows-only live smoke. Uses a signed-in OMP session and consumes model credits."""

from winpty import PtyProcess
from queue import Queue, Empty
from threading import Thread
from pathlib import Path
import re, shutil, time, json

root = Path(__file__).parent
repo = Path.cwd()
args = [
    shutil.which("omp"),
    "--model=anthropic/claude-opus-5-5",
    "--thinking=medium",
    "--no-session",
    "--no-prewalk",
    "--no-extensions",
    "--no-title",
    "--no-lsp",
    "--no-skills",
    "--no-rules",
    "--no-context-files",
    "--prepaint=off",
    "--config=" + str(repo / "core/overlay.yml"),
    "-e",
    str(repo / "omp/index.mjs"),
]
cli = PtyProcess.spawn(args, cwd=str(root / "fixtures/focus"), dimensions=(33, 150))
q = Queue()
requests = Queue()


def reader():
    try:
        while requests.get() and cli.isalive():
            q.put(cli.read(32768))
    except EOFError:
        pass
    finally:
        q.put(None)


thread = Thread(target=reader, daemon=True)
thread.start()
ansi = re.compile(r"\x1b\[[0-?]*[ -/]*[@-~]|\x1b\][^\x07]*(?:\x07|\x1b\\)")


def until(pattern, t):
    until = time.monotonic() + t
    text = ""
    while time.monotonic() < until:
        requests.put(True)
        try:
            data = q.get(timeout=max(0.001, until - time.monotonic()))
        except Empty:
            break
        if data is None:
            break
        text += data
        cleaned = ansi.sub("", text).replace("\r", "")
        if re.search(pattern, cleaned, re.I):
            return cleaned
    print("unmatched:", pattern, re.sub(r"\s+", " ", ansi.sub("", text))[-720:])
    raise RuntimeError("condition unmet")


try:
    until(r"Opus|5-5|/help|[›❯]|dock/composer|browse every command", 18)
    cli.write("/enhance-f")
    menu = until(r"essential gaps|enhance-fast", 8)
    print("command completion:", re.sub(r"\s+", " ", menu)[-270:])
    draft = next(
        c["draft"]
        for c in json.loads((root / "cases.json").read_text(encoding="utf8"))
        if c["id"] == "short"
    )
    cli.write("ast " + draft)
    echoed = until("smoke yok", 8)
    cli.write("\r")
    done = until(re.escape(draft) + "|Enhance failed|Enhance cancelled", 92)
    clean = re.sub(r"\s+", " ", done)
    print("composer result:", clean[-650:])
    assert draft in done and "Fast-enhancing" in done and "Prompt enhanced." not in done
finally:
    requests.put(False)
    thread.join(timeout=1)
    if cli.isalive():
        cli.write("\x03\x03")
    try:
        cli.close()
    except PermissionError:
        if cli.isalive():
            raise
