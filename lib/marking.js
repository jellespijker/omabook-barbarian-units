// Marking: measures made into Omabook's marks (0.8.0), and the one place that
// touches `omabook.marks`, so it can be tried with a stand-in.
var Marking = (function () {
    "use strict";

    const most = 2000;
    const longest = 500;
    // How many words either side are tried to tell one occurrence from the rest.
    const widths = [3, 8, 20];
    // The most characters of the words on either side (Omabook's limit).
    const neighbours = 200;
    // How many are told apart in one call: each goes through the whole section.
    const slice = 100;
    const needs = "Barbarian Units needs Omabook 0.8.0 or newer to mark words in a book.";
    let standIn = null;

    function use(marks) { standIn = marks; }

    function target() { return standIn || omabook.marks || null; }

    function available() { return target() !== null; }

    const unseen = /[­​⁠﻿]/g;
    // Everything that parts words: all but letters and figures.
    const between = /[\s!-\/:-@\[-`{-~¡-©«¬®-±¶·»¿×÷ -⅏←-⯿　-〿]+/g;

    // The words of a text as Omabook compares neighbours (whole words, capitals
    // counting, punctuation not), a space around each. Finding one such string
    // in another finds every place a mark would, and perhaps more.
    function loose(text) {
        const words = text.replace(unseen, "").replace(/(\d)[.,](?=\d)/g, "$1\u0001").replace(between, " ").trim();
        return " " + words + " ";
    }

    // Up to `count` whole words before `start`, in the same paragraph, no
    // longer than Omabook keeps.
    function leading(text, start, count) {
        const from = Math.max(text.lastIndexOf("\n", start - 1) + 1, start - neighbours);
        const words = text.slice(from, start).match(/\S+\s*/g) || [];
        // The first may be the end of a longer word.
        if (from > 0 && /\S/.test(text.charAt(from - 1)))
            words.shift();
        return words.slice(-count).join("").trim();
    }

    function trailing(text, end, count) {
        const line = text.indexOf("\n", end);
        const to = Math.min(line < 0 ? text.length : line, end + neighbours);
        const words = text.slice(end, to).match(/\s*\S+/g) || [];
        if (to < text.length && /\S/.test(text.charAt(to)))
            words.pop();
        return words.slice(0, count).join("").trim();
    }

    function occurrences(whole, needle) {
        let count = 0;
        for (let at = whole.indexOf(needle); at >= 0; at = whole.indexOf(needle, at + 1))
            count += 1;
        return count;
    }

    function markOf(text, measure, width) {
        return {text: measure.text, tooltip: measure.tooltip.slice(0, longest),
                before: leading(text, measure.start, width), after: trailing(text, measure.end, width)};
    }

    function needleOf(mark) { return loose(mark.before + mark.text + mark.after); }

    // `measures` in the groups whose marks would read alike.
    function grouped(text, measures, width) {
        const groups = new Map();
        measures.forEach(function (measure) {
            const mark = markOf(text, measure, width);
            const key = [mark.before, mark.text, mark.after, mark.tooltip].map(loose).join("\u0000");
            const group = groups.get(key) || {mark: mark, measures: []};
            group.measures.push(measure);
            groups.set(key, group);
        });
        return Array.from(groups.values());
    }

    // Whether a group's mark fits its own places and no others: not where the
    // same words also stand somewhere that is no measure, or means another
    // amount. `whole` is loose(text).
    function fits(whole, group) {
        const needle = loose(group.mark.before + " " + group.mark.text + " " + group.mark.after);
        return occurrences(whole, needle) <= group.measures.length;
    }

    // `kept` with, for the measures `left` over, one mark without neighbours
    // where every place their words stand is a measure of the same amount
    // ("Ten miles. Ten miles."): it takes the place of those words' others.
    function everywhere(whole, measures, left, kept) {
        function alike(one) { return loose(one.text) + "\u0000" + one.tooltip; }
        let marks = kept;
        const tried = new Set();
        left.forEach(function (measure) {
            const key = alike(measure);
            if (tried.has(key))
                return;
            tried.add(key);
            const same = measures.filter(function (one) { return alike(one) === key; });
            if (occurrences(whole, loose(measure.text)) > same.length)
                return;
            marks = marks.filter(function (mark) { return alike(mark) !== key; });
            marks.push({text: measure.text, tooltip: measure.tooltip.slice(0, longest), before: "", after: ""});
        });
        return marks;
    }

    // A promise of the marks of a section's measures. Where a mark would fit
    // other places too, more of the words around are said, and where even that
    // doesn't tell them apart, nothing is marked (unless all of them mean the
    // same). `pace(items, step)` goes through the groups (Scan.each, to keep
    // every call short).
    function marks(text, measures, pace) {
        const whole = loose(text);
        const kept = [];
        function round(left, at) {
            if (left.length === 0 || at === widths.length)
                return Promise.resolve(everywhere(whole, measures, left, kept).slice(0, most));
            const groups = grouped(text, left, widths[at]);
            const slices = [];
            for (let from = 0; from < groups.length; from += slice)
                slices.push(groups.slice(from, from + slice));
            const rest = [];
            return pace(slices, function (some) {
                some.forEach(function (group) {
                    if (fits(whole, group))
                        kept.push(group.mark);
                    else
                        group.measures.forEach(function (measure) { rest.push(measure); });
                });
            }).then(function () { return round(rest, at + 1); });
        }
        return round(measures, 0);
    }

    // Replaces the plugin's marks in a section; how many Omabook kept.
    function set(book, section, list) {
        if (!available())
            throw new Error(needs);
        return target().set(book, section, list.slice(0, most));
    }

    // Takes the marks of a book away, or of every book when none is given.
    function clear(book) {
        if (!available())
            return;
        if (book === undefined)
            target().clear();
        else
            target().clear(book);
    }

    return {use: use, available: available, marks: marks, set: set, clear: clear, needs: needs};
})();
