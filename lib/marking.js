// Marking: measures made into Omabook's marks (0.8.0), and the one place that
// touches `omabook.marks`, so it can be tried with a stand-in.
var Marking = (function () {
    "use strict";

    const most = 2000;
    const longest = 500;
    // How many words either side are tried to tell one occurrence from the rest.
    const widths = [3, 8, 20];
    // How many are told apart in one call: each goes through the whole section.
    const slice = 100;
    const needs = "Barbarian Units needs Omabook 0.8.0 or newer to mark words in a book.";
    let standIn = null;

    function use(marks) { standIn = marks; }

    function target() { return standIn || omabook.marks || null; }

    function available() { return target() !== null; }

    // Text as Omabook matches it, and more loosely: without soft hyphens or
    // any white space, in one case. A match here counts as an occurrence.
    function loose(text) { return text.replace(/[\s­]+/g, "").toLowerCase(); }

    // Up to `count` words before `start`, in the same paragraph.
    function leading(text, start, count) {
        const from = text.lastIndexOf("\n", start - 1) + 1;
        const words = text.slice(Math.max(from, start - 40 * count), start).match(/\S+\s*/g) || [];
        return words.slice(-count).join("").trim();
    }

    function trailing(text, end, count) {
        let to = text.indexOf("\n", end);
        to = to < 0 ? text.length : to;
        const words = text.slice(end, Math.min(to, end + 40 * count)).match(/\s*\S+/g) || [];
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
        const needle = loose(group.mark.before + group.mark.text + group.mark.after);
        return occurrences(whole, needle) <= group.measures.length;
    }

    // A promise of the marks of a section's measures. Where a mark would fit
    // other places too, more of the words around are said, and where even that
    // doesn't tell them apart, nothing is marked. `pace(items, step)` goes
    // through the groups (Scan.each, to keep every call short).
    function marks(text, measures, pace) {
        const whole = loose(text);
        const kept = [];
        function round(left, at) {
            if (left.length === 0 || at === widths.length)
                return Promise.resolve(kept.slice(0, most));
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
