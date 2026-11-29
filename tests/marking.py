"""The sections of the book being read, marked: which words, with which neighbours, and when not at all.
`omabook.marks` is the stand-in (standin.js); `real` checks against Omabook's own, from 0.8.0.
"""

import re

PICKS = [
    [
        "He paid ten pounds. Later the fish, ten pounds in weight, was landed.",
        "She was a hun\u00addred feet up; a hundred feet below lay the sea.",
        "He was twenty-six feet from us, and six feet tall.",
    ],
    ["The road ran for twelve miles."],
    ["Another nine miles remained."],
]

# Two occurrences nothing but their distant surroundings tell apart: one is money, one isn't.
ALIKE = "x " * 40


def words(text):
    """The words of a text as Omabook compares them: whole, capitals counting, punctuation not."""
    return " " + " ".join(re.findall(r"[^\W_]+", text.replace("\u00ad", ""))) + " "


def places(text, mark):
    """In how many places of a text a mark's words and neighbours stand."""
    needle = words(f"{mark['before']} {mark['text']} {mark['after']}")
    return len(re.findall(f"(?={re.escape(needle)})", words(text)))


def stored(bench, book, section):
    return bench.ok("standinMarks").get(f"{book}:{section}")


def texts(marks):
    return [mark["text"] for mark in marks]


def choosing(bench, step, book):
    done = bench.ok("markSection", book, 0)
    marks = stored(bench, book, 0)
    assert done["kept"] == done["found"] == len(marks), (done, marks)
    assert sorted(texts(marks)) == sorted(["ten pounds", "a hun­dred feet", "a hundred feet", "twenty-six feet", "six feet"]), marks
    whole = bench.omabook("text", book, "--section", 0).stdout
    for mark in marks:
        assert mark["text"] in whole and mark["tooltip"].strip() and len(mark["tooltip"]) <= 500, mark
        assert places(whole, mark) == 1, mark
    weight = [mark for mark in marks if mark["text"] == "ten pounds"][0]
    assert "fish" in weight["before"] and weight["tooltip"] == "about 4.5 kilograms", weight
    step("a section's measures are marked with neighbouring words that pick their own occurrence, never the money one")

    paragraph = f"{ALIKE}the sum of ten pounds {ALIKE}"
    twins = f"{paragraph}\nThe fish weighed ten pounds.\n{ALIKE}weighed the sum of ten pounds {ALIKE}"
    found = bench.ok("marks", twins)
    assert [mark["before"].endswith("weighed") for mark in found] == [True], found
    alike = f"{ALIKE}ten pounds of sugar {ALIKE}\n{ALIKE}ten pounds {ALIKE}"
    assert all(places(alike, mark) == 1 for mark in bench.ok("marks", alike))
    long = bench.ok("marks", f"{'abcdefghij' * 30} {'longer ' * 60}ten miles{' longer' * 60}")
    assert all(len(one["before"]) <= 200 and len(one["after"]) <= 200 for one in long), long
    assert all(word == "longer" for one in long for word in f"{one['before']} {one['after']}".split()), long
    twice = bench.ok("marks", "Ten miles.\nTen miles.")
    assert [(one["text"], one["before"], one["after"]) for one in twice] == [("Ten miles", "", ".")], twice
    # The same words, twenty and more of them alike on either side, once a weight and once not (the full
    # stop parts them, and Omabook compares words alone): neither can be picked, so neither is marked.
    around = "y " * 30
    unpickable = f"{around}he weighed ten pounds {around}\n{around}he weighed. ten pounds {around}"
    assert bench.ok("measures", unpickable) == [["ten pounds", "about 4.5 kilograms"]]
    assert bench.ok("marks", unpickable) == []
    step("words that stand elsewhere too, as no measure, are told apart or left unmarked")


def reading(bench, step, book):
    bench.run("event:page.turned", {"id": book, "section": 0, "sections": 3})
    kept = bench.ok("standinMarks")
    assert f"{book}:0" in kept and f"{book}:1" in kept and f"{book}:2" not in kept, kept.keys()
    assert texts(kept[f"{book}:1"]) == ["twelve miles"], kept
    bench.run("event:book.opened", {"id": book, "section": 2, "sections": 3})
    assert texts(stored(bench, book, 2)) == ["nine miles"]
    step("turning to a page or opening a book marks that section and the next")


def switching(bench, step, book):
    assert bench.ok("setBook", book, False) is False
    assert not [key for key in bench.ok("standinMarks") if key.startswith(f"{book}:")]
    bench.run("event:page.turned", {"id": book, "section": 0, "sections": 3})
    assert stored(bench, book, 0) is None
    assert bench.ok("setBook", book, True) is True
    toggled = bench.run("command:book", {"book": book, "place": "reader"})
    assert toggled["result"] is False and "off for Picks" in " ".join(toggled["said"]), toggled
    assert bench.run("command:book", {"book": book, "place": "reader"})["result"] is True
    step("the plugin is switched off and on for a book, by function and by command, and its marks go with it")

    bench.ok("changeSettings", {"kinds": ["distance"]})
    bench.ok("markSection", book, 0)
    assert stored(bench, book, 0) == []
    assert "kinds of measure" in bench.refused("changeSettings", {"kinds": ["time"]})
    assert "imperial" in bench.refused("changeSettings", {"gallons": "metric"})
    assert bench.ok("changeSettings", {"kinds": ["length", "distance", "area", "volume", "weight", "temperature"]})["model"] is False
    assert bench.run("command:settings", {"book": 0, "place": "global"}).get("error") is None
    step("the settings choose the kinds of measure; what isn't one is refused")


def leaving(bench, step):
    dutch = bench.epub("Zee", [["Wij liepen ten miles."]], language="nl")
    bench.run("event:page.turned", {"id": dutch, "section": 0, "sections": 1})
    assert stored(bench, dutch, 0) is None
    step("a book in another language is left alone")


def long(bench, step):
    sentence = "The ridge was a hundred feet high, ten miles off, and he had cold feet and ten pounds in the bank. "
    paragraphs = [f"Part {number}. {sentence * 20}" for number in range(300)]
    book = bench.epub("Long", [paragraphs])
    done = bench.ok("markSection", book, 0)
    assert done["found"] > 0 and done["kept"] == done["found"], done
    size = len("".join(paragraphs)) // 1000
    step(f"a section of {size} thousand characters is marked in pieces, within the engine's time")


def check(bench, step):
    book = bench.epub("Picks", PICKS)
    choosing(bench, step, book)
    reading(bench, step, book)
    switching(bench, step, book)
    leaving(bench, step)
    long(bench, step)


def real(bench, step):
    """Against Omabook's own marks (0.8.0)."""
    book = bench.epub("Picks", PICKS)
    done = bench.ok("markSection", book, 0)
    assert done["kept"] == done["found"] > 0, done
    step("Omabook keeps every mark of a section")
