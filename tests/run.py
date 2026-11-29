#!/usr/bin/env python3
"""The plugin's tests in a scratch library: the examples of tests.json, marking the sections being read
(with a stand-in for `omabook.marks`) and the optional model (with a stand-in server).

    python3 tests/run.py            # needs `omabook` on the PATH, or OMABOOK=/path/to/omabook
    python3 tests/run.py --keep     # leave the scratch folder behind, to look at

Everything happens in a scratch folder: HOME and the XDG folders point into it, so no real settings,
plugins or library are read or written. The plugin is copied into the scratch config's plugin folder; on
an Omabook older than the copy asks for (0.8.0), the copy's plugin.json is lowered to it. Marking is
checked against Omabook's own marks where it has them.
"""

import json
import os
import sys
from concurrent.futures import ThreadPoolExecutor

import marking
import model
from bench import NAME, OMABOOK, ROOT, Bench


def loading(bench, step):
    if bench.older:
        refused = bench.run("measures", "ten miles")
        assert f"Needs Omabook {bench.manifest['omabook']} or newer" in refused.get("error", ""), refused
        step(f"Omabook {bench.version} says the plugin needs {bench.manifest['omabook']}")
    bench.lower()
    check = json.loads(bench.omabook("plugin", "check", NAME, "--folder", bench.plugins, "--json").stdout)
    assert check["ok"], check
    registered = json.dumps(check["registered"])
    for expected in ("book.opened", "page.turned", "library.switched", "settings"):
        assert expected in registered, (expected, registered)
    step("the plugin loads and registers its commands and events")


def examples(bench, step):
    with open(os.path.join(ROOT, "tests.json"), encoding="utf-8") as file:
        cases = json.load(file)

    def failure(case):
        answer = bench.run(case["run"], *case["arguments"])
        if answer.get("error") or answer.get("result") != case["expect"]:
            got = answer.get("error") or json.dumps(answer.get("result"), ensure_ascii=False)
            return f"{case['name']}: expected {json.dumps(case['expect'], ensure_ascii=False)}, got {got}"
        return None

    with ThreadPoolExecutor(max_workers=4) as pool:
        failures = [one for one in pool.map(failure, cases) if one]
    assert not failures, f"{len(failures)} of {len(cases)} examples failed:\n" + "\n".join(failures)
    step(f"the {len(cases)} examples of tests.json answer as they should")


def without_marks(bench, step):
    """An Omabook without `omabook.marks`: the plugin says so instead of failing somewhere inside."""
    book = bench.epub("Plain", [["It is ten miles."]])
    assert "needs Omabook 0.8.0" in bench.refused("markSection", book, 0)
    turned = bench.run("event:page.turned", {"id": book, "section": 0, "sections": 1})
    assert not turned.get("error") and "needs Omabook 0.8.0" in " ".join(turned["said"]), turned
    step("without omabook.marks it says plainly that marking needs Omabook 0.8.0")


def main():
    if not OMABOOK:
        sys.exit("omabook was not found: put it on the PATH or set OMABOOK=/path/to/omabook.")
    bench = Bench()
    passed = []

    def step(title):
        passed.append(title)
        print(f"ok {len(passed):2d}  {title}", flush=True)

    try:
        loading(bench, step)
        examples(bench, step)
        if bench.marks:
            marking.real(bench, step)
        else:
            without_marks(bench, step)
        bench.stand_in()
        marking.check(bench, step)
        model.check(bench, step)
    finally:
        if "--keep" in sys.argv:
            print(f"kept: {bench.scratch}")
        else:
            bench.close()
    print(f"All {len(passed)} steps passed.")


if __name__ == "__main__":
    main()
