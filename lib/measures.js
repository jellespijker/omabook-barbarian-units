// Measures: a text's measures, from end to end: found (Finder), judged
// (Guards) and converted (Convert), for the kinds asked for.
var Measures = (function () {
    "use strict";

    const kinds = ["length", "distance", "area", "volume", "weight", "temperature"];

    function kindOf(found) {
        if (found.power > 1)
            return found.power === 2 ? "area" : "volume";
        return Units.get(found.unit).kind;
    }

    function systemOf(options) { return options.gallons === "us" ? "us" : "imperial"; }

    function measure(tokens, found, kind, offset, options) {
        return {start: offset + found.start, end: offset + found.end, text: found.text, unit: found.unit,
                number: found.amounts[0][0].value, kind: kind,
                tooltip: Convert.tooltip(found, Context.before(tokens, found.from, 3), systemOf(options))};
    }

    // A measure is said within a paragraph, so each is read by itself.
    function paragraph(text, offset, options, result) {
        const wanted = Array.isArray(options.kinds) ? options.kinds : kinds;
        const tokens = Tokens.cut(text);
        Finder.find(text, tokens).forEach(function (found) {
            const kind = kindOf(found);
            const verdict = wanted.indexOf(kind) < 0 ? "no" : Guards.judge(tokens, found);
            if (verdict !== "no")
                result[verdict === "yes" ? "sure" : "unsure"].push(measure(tokens, found, kind, offset, options));
        });
    }

    // {sure: [measure], unsure: [measure]} of `text`, each {start, end, text,
    // unit, number, kind, tooltip}. `options`: {kinds, gallons}.
    function find(text, options) {
        const result = {sure: [], unsure: []};
        let offset = 0;
        Util.text(text).split("\n").forEach(function (line) {
            paragraph(line, offset, Util.object(options), result);
            offset += line.length + 1;
        });
        return result;
    }

    return {find: find, kinds: kinds};
})();
