"""Live Windows Alt+E smoke. Run the unpacked file from the repository root. Uses model credits."""

import json
import queue
import re
import shutil
import threading
import time
from pathlib import Path

import pyte
from winpty import PtyProcess

root = Path.cwd()
lab = Path(__file__).resolve().parent
sample = json.loads((lab / "pty-v4.json").read_text(encoding="utf-8"))
draft = sample["draft"]
args = [
    shutil.which("omp"),
    "--no-prewalk",
    "--no-session",
    "--no-title",
    "--no-context-files",
    "--no-extensions",
    "--no-rules",
    "--no-lsp",
    "--no-skills",
    "--model=" + sample["model"],
    "--thinking=" + sample["effort"],
    "--config=" + str(root / "core/overlay.yml"),
    "-e",
    str(root / "omp/index.mjs"),
]
terminal = PtyProcess.spawn(args, cwd=str(lab / "fixtures/query"), dimensions=(40, 146))
chunks = queue.Queue()
requests = queue.Queue()
screen = pyte.Screen(146, 40)
stream = pyte.Stream(screen)


def feed():
    try:
        # Only read on demand: closing pywinpty during a pending recv aborts its socket.
        while requests.get():
            chunks.put(terminal.read(16384))
    except EOFError:
        pass
    finally:
        chunks.put(None)


def until(pattern, timeout=20):
    end = time.monotonic() + timeout
    plain = ""
    while time.monotonic() < end:
        requests.put(True)
        try:
            data = chunks.get(timeout=max(0, end - time.monotonic()))
        except queue.Empty:
            break
        if data is None:
            break
        stream.feed(data)
        plain += re.sub(r"\x1b\[[0-9;?<>:]*[ -/]*[@-~]", "", data)
        if re.search(pattern, plain, re.IGNORECASE):
            return " ".join(" ".join(screen.display).split())
    raise RuntimeError(f"Composer did not show {pattern}")


reader = threading.Thread(target=feed, daemon=True)
reader.start()
try:
    until(r"Opus 5\.5|opus-5-5")
    terminal.write("\x1b[200~" + draft + "\x1b[201~")
    until(re.escape(draft.split()[-1]))
    terminal.write("\x1be")
    enhanced = until(r"Prompt enhanced\.", 90)
    assert draft in enhanced and "smoke" in enhanced.lower()
    assert not re.search(r"<(append-to|keep)-draft/>", enhanced)
    terminal.write("\x1be")
    restored = until(r"Restored your draft\.")
    assert draft in restored and "smoke" not in restored.lower()
    print("Alt+E appended the missing checks and a second Alt+E restored the original.")
finally:
    requests.put(False)
    reader.join(timeout=1)
    if terminal.isalive():
        terminal.write("\x03\x03")
        terminal.close(force=True)
