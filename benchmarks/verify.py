"""Recount the frozen studies without running any generated code or contacting a model."""

import argparse
import hashlib
import json
import shutil
from pathlib import Path
from statistics import mean
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parent
SHA256 = {
    "original": "4adbcd317c33fedfd99ab4532a6f333ff83a1ee9dd462b641eed9e66f5eff6d3",
    "adaptive": "6075406cbd64b1d98a667d075c42a2ba8216077cbdc41fcc8078cf3b8b3b3e0a",
    "projects": "5d95c0dd844a9d0d908b0b49d73a324177d317dcc7b730d522e1cb72987f06c8",
}


def require(condition, label):
    if not condition:
        raise ValueError(f"Evidence mismatch: {label}")


def checks(case, record):
    # The earliest queue probe stored required and optional verdicts in a flat map.
    required = record.get("required", record)
    extras = record.get("extras", record)
    keys = case.get("extra", case.get("extras", []))
    return [required[k] for k in case["required"]], [extras[k] for k in keys]


def original(load):
    report = load("comparison.json")
    cases = load("cases.json")
    for arm in report["arms"]:
        stats = report["metrics"][arm]
        samples = [load(f"results/{c['id']}-{arm}-{i}-rewrite.json") for c in cases for i in (1, 2)]
        length = round(mean(len(s["text"]) for s in samples), 2)
        require(len(samples) == stats["n"] and length == stats["mean_characters"], arm)
        core, extra = [], []
        for case in cases:
            if not case.get("outcome"):
                continue
            name = f"results/{case['id']}-{arm}-1"
            compact = case["id"] == "palette"
            load(name + ("-compact" if compact else "-solution") + ".json")
            result = load(name + ("-compact" if compact else "") + "-checks.json")
            required, optional = checks(case, result)
            core.extend(required)
            extra.extend(optional)
        expected = stats["compact_product"]
        require(
            (sum(core), len(core), sum(extra), len(extra))
            == (
                expected["passed_core_total"],
                expected["core_checks"],
                expected["passed_extras_total"],
                expected["extra_checks"],
            ),
            arm,
        )
        print(
            f"  {arm:10} {length:7.2f} chars   compact: {sum(core)}/{len(core)} required, {sum(extra)}/{len(extra)} extra"
        )


def adaptive(load):
    report = load("metrics.json")
    for arm, pipeline in report["product_pipelines"].items():
        core, extra = [], []
        complete = first = kept = 0
        for case in load("cases.json"):
            for i in (1, 2):
                name = f"{case['id']}-{arm}-{i}"
                if arm != "raw":
                    rewrite = load(f"final/{name}-rewrite.json")
                    kept += rewrite["text"] == case["draft"]
                if not case.get("file"):
                    continue
                load(f"final/{name}-product.json")
                record = load(f"final/{name}-checks.json")
                required, optional = checks(case, record)
                core.extend(required)
                extra.extend(optional)
                passed = all(required) and not record["errors"]
                complete += passed
                first += passed and load(f"failed/{name}-rewrite.json", optional=True) is None
        totals = pipeline["total"]
        for key, value in {
            "first": first,
            "successful": complete,
            "needed": sum(core),
            "possible": len(core),
            "extra": sum(extra),
            "optional": len(extra),
        }.items():
            require(totals[key] == value, f"{arm} {key}")
        if arm != "raw":
            require(kept == report["rewrite_summary"][arm]["kept"], f"{arm} verbatim")
        print(
            f"  {arm:10} {first}/{totals['n']} first call, {complete} after retries, {sum(core)}/{len(core)} required"
        )


def projects(load):
    report = load("metrics.json")
    rounds = load("development-rounds.json")
    previous = load("complex-metrics.json")["results"]
    combined = {"raw": [], "v4": []}
    for group in report["sets"]:
        summaries = {k: v["summary"] for k, v in report["results"][group].items()}
        if group == "cases":
            for k in ("prior", "published"):
                old = previous[k]["totals"]
                summaries[k] = dict(
                    passed=old["first_valid"],
                    n=old["n"],
                    checks=old["required_met"],
                    max=old["required_total"],
                    extra=old["extra_met"],
                    possibleExtras=old["extra_total"],
                )
            for k, data in rounds["development"].items():
                summaries[k] = data[k]["summary"]
        if group == "unseen":
            summaries["v3"] = rounds["firstIndependentV3"]["v3"]["summary"]
        print(f"  {group}")
        for arm, expected in summaries.items():
            rows = []
            for case in load(group + ".json"):
                for i in (1, 2):
                    name = f"{case['id']}-{arm}-{i}"
                    inputs = []
                    if arm != "raw":
                        inputs.append(load(f"answers/{name}-rewrite.json"))
                    if not case.get("control"):
                        inputs.append(load(f"answers/{name}-product.json"))
                    for sample in inputs:
                        require(
                            sample["model"] == "anthropic/claude-opus-5-5"
                            and sample["thinking"] == "medium"
                            and sample["status"] == 0
                            and sample["text"].strip(),
                            name,
                        )
                    if case.get("control"):
                        continue
                    result = load(f"results/{name}.json")
                    required, extras = checks(case, result)
                    row = dict(
                        n=1,
                        passed=int(all(required) and not result["errors"]),
                        checks=sum(required),
                        max=len(required),
                        extra=sum(extras),
                        possibleExtras=len(extras),
                        usd=sum(s["cost"] for s in inputs),
                        ms=sum(s["ms"] for s in inputs),
                    )
                    require(
                        row["passed"] == result["passed"]
                        and result["ok"] == row["checks"]
                        and result["extra"] == row["extra"],
                        name,
                    )
                    rows.append(row)
            show(arm, rows, expected)
            if arm in combined:
                combined[arm].extend(rows)
    print("  all paired tasks")
    for arm, rows in combined.items():
        show(arm, rows, report["comparison"]["aggregate"][arm])


def show(arm, rows, expected):
    totals = {k: sum(row[k] for row in rows) for k in rows[0]}
    for k in ("n", "passed", "checks", "max", "extra", "possibleExtras"):
        require(totals[k] == expected[k], f"{arm}: {k}")
    seconds = totals["ms"] / len(rows) / 1000
    if "usd" in expected:
        require(round(totals["usd"], 6) == expected["usd"], f"{arm} cost")
        require(round(seconds, 2) == expected.get("meanSec", expected.get("meanSeconds")), f"{arm} time")
    print(
        f"    {arm:10} {totals['passed']}/{len(rows)} complete   {totals['checks']}/{totals['max']} required   "
        f"{totals['extra']}/{totals['possibleExtras']} extra   ${totals['usd']:.2f}   {seconds:.2f}s mean"
    )


def study(name, count, destination):
    folder = ROOT / name
    path = folder / "samples.zip"
    require(hashlib.sha256(path.read_bytes()).hexdigest() == SHA256[name], path)
    with ZipFile(path) as samples:
        names = set(samples.namelist())

        def load(key, *, optional=False):
            if key in names:
                return json.loads(samples.read(key))
            if optional:
                return None
            return json.loads((folder / key).read_text(encoding="utf-8"))

        # Reports are also exposed as text on GitHub. Compare content, not line endings.
        for path in folder.glob("*.json"):
            source = "history/" + path.name
            if name == "projects":
                source = (
                    "history/complex/metrics.json"
                    if path.name == "complex-metrics.json"
                    else "history/final/" + path.name
                )
            require(load(path.name) == load(source), str(path))
        for image in folder.glob("*.png"):
            require(image.read_bytes() == samples.read(f"results/{image.name}"), str(image))
        print(name)
        count(load)
        if destination:
            target = destination / name
            samples.extractall(target)
            for f in folder.iterdir():
                if f.suffix in {".json", ".mjs", ".py"}:
                    shutil.copyfile(f, target / f.name)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--unpack", type=Path, help="also prepare a new directory outside the checkout for replay"
    )
    dest = parser.parse_args().unpack
    if dest:
        if dest.resolve().is_relative_to(ROOT.parent):
            parser.error(
                "Keep fixtures outside the checkout so node --test does not discover their tests."
            )
        dest.mkdir(parents=True, exist_ok=False)
    for name, count in (("original", original), ("adaptive", adaptive), ("projects", projects)):
        study(name, count, dest)
