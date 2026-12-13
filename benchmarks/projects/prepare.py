"""Materialize the four pinned source trees next to the unpacked project probes."""

import hashlib
import io
import json
import posixpath
import tarfile
import tempfile
from pathlib import Path, PurePosixPath
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parent


def source_bytes(name, source):
    local = ROOT / f"{name}.tar.gz"
    if local.is_file():
        data = local.read_bytes()
    else:
        url = source.get("archive") or source["upstream"].replace(
            "github.com/", "codeload.github.com/"
        ).replace("/tree/", "/tar.gz/refs/tags/")
        with urlopen(url, timeout=60) as response:
            data = response.read()
    if hashlib.sha256(data).hexdigest() != source["sha256"]:
        raise ValueError(f"{name}: archive differs from sources.json")
    return data


def unpack(name, source, destination):
    # Never extract links. Read the in-tree file they point to instead, also on Windows.
    with tarfile.open(fileobj=io.BytesIO(source_bytes(name, source)), mode="r:gz") as archive:
        top = archive.next().name.split("/")[0]
        prefix = top + ("/examples/javascript-es6/" if name == "todomvc" else "/")
        count = 0
        for entry in archive.getmembers():
            if entry.isdir() or not entry.name.startswith(prefix):
                continue
            relative = PurePosixPath(entry.name[len(prefix) :])
            target = destination / relative
            if not target.resolve().is_relative_to(destination):
                raise ValueError(entry.name)
            if entry.issym():
                path = posixpath.normpath(posixpath.join(posixpath.dirname(entry.name), entry.linkname))
                if not path.startswith(prefix):
                    raise ValueError(path)
                entry = archive.getmember(path)
            if not entry.isfile():
                raise ValueError(entry.name)
            target.parent.mkdir(parents=True, exist_ok=True)
            with archive.extractfile(entry) as src, target.open("xb") as output:
                output.write(src.read())
            count += 1
        expected = source["files"] + source.get("materialized_symlinks", 0)
        if count != expected:
            raise ValueError(f"{name}: expected {expected} files, found {count}")
        print(f"{name}: {count} files")


if __name__ == "__main__":
    if not (ROOT / "answers").is_dir():
        raise SystemExit("Run this from the copy created by verify.py --unpack first.")
    fixtures = ROOT / "fixtures"
    if fixtures.exists():
        raise SystemExit("fixtures already exists; use a fresh replay directory.")
    with tempfile.TemporaryDirectory(dir=ROOT) as temp:
        staged = Path(temp) / "fixtures"
        for name, source in json.loads((ROOT / "sources.json").read_text(encoding="utf-8")).items():
            unpack(name, source, staged / name)
        staged.rename(fixtures)
