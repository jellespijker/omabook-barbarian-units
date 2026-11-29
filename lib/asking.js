// Asking: the phrases the rules can't settle, put to the model the person
// chose, when they let it (off to start with; a hosted one only when they
// allow that too). Only what its answer says of the text as the rules read it
// is believed: the phrase must be in the passage, over the phrase asked
// about, with the same unit and number.
var Asking = (function () {
    "use strict";

    const batch = 20;
    const batches = 2;
    const around = 160;
    // Answers are remembered, so a passage is asked about once.
    const remembered = 2000;

    // Whether a model may be asked now: {available, message}.
    function reach(settings) {
        if (!settings.model)
            return {available: false, message: "Asking a model is off."};
        const status = Util.object(omabook.ai.status({capability: "quick", model: "quick", hosted: settings.hosted}));
        return {available: status.available === true, message: Util.text(status.message)};
    }

    // The words around a phrase, within its paragraph.
    function passage(text, measure) {
        const line = text.lastIndexOf("\n", measure.start) + 1;
        let end = text.indexOf("\n", measure.end);
        end = end < 0 ? text.length : end;
        return text.slice(Math.max(line, measure.start - around), Math.min(end, measure.end + around))
            .replace(/­/g, "");
    }

    function candidate(text, measure, index) {
        return {id: index + 1, passage: passage(text, measure), phrase: measure.text.replace(/­/g, ""),
                unit: measure.unit, number: measure.number, measure: measure};
    }

    // The list in a model's answer, whatever it says around it.
    function listed(answer) {
        const text = Util.text(answer);
        const from = text.indexOf("[");
        const to = text.lastIndexOf("]");
        if (from < 0 || to < from)
            return null;
        try {
            const found = JSON.parse(text.slice(from, to + 1));
            return Array.isArray(found) ? found : null;
        } catch (error) {
            return null;
        }
    }

    // Whether one entry of an answer agrees with the text.
    function agrees(entry, one) {
        const phrase = Util.text(Util.object(entry).phrase).replace(/­/g, "");
        if (!phrase || one.passage.indexOf(phrase) < 0 || phrase.indexOf(one.phrase) < 0)
            return false;
        const number = Number(entry.number);
        return Util.text(entry.unit) === one.unit && Math.abs(number - one.number) <= Math.abs(one.number) * 0.001;
    }

    // The candidates the answer confirms, by id; null when it is no answer.
    function confirmed(answer, candidates) {
        const entries = listed(answer);
        if (entries === null)
            return null;
        return candidates.filter(function (one) {
            return entries.some(function (entry) { return Util.object(entry).id === one.id && agrees(entry, one); });
        });
    }

    // A short mark of a passage, so no words of a book are kept (FNV-1a, twice).
    function hash(text) {
        let first = 0x811c9dc5;
        let second = 0x1000193;
        for (let at = 0; at < text.length; at += 1) {
            first = Math.imul(first ^ text.charCodeAt(at), 16777619);
            second = Math.imul(second + text.charCodeAt(at), 2246822519);
        }
        return (first >>> 0).toString(16) + (second >>> 0).toString(16) + "." + text.length;
    }

    function remember(asked, yes) {
        const known = Util.object(omabook.settings.get("answers", {}));
        asked.forEach(function (one) { known[one.key] = yes.indexOf(one) >= 0; });
        const keys = Object.keys(known);
        keys.slice(0, Math.max(0, keys.length - remembered)).forEach(function (key) { delete known[key]; });
        omabook.settings.set("answers", known);
    }

    function askBatch(candidates, hosted) {
        return omabook.ai.ask(Prompts.question(candidates), {system: Prompts.reader, model: "quick", hosted: hosted})
            .then(function (answer) {
                const yes = confirmed(answer, candidates);
                if (yes === null)
                    return [];
                remember(candidates, yes);
                return yes;
            });
    }

    // A promise of {measures (those of `unsure` a model confirmed), asked (how
    // many were put to it)}. A model that fails confirms nothing.
    function confirm(text, unsure, settings) {
        // Switched off, nothing a model said counts either.
        if (!settings.model)
            return Promise.resolve({measures: [], asked: 0});
        const known = Util.object(omabook.settings.get("answers", {}));
        const yes = [];
        const open = [];
        unsure.forEach(function (measure) {
            const one = candidate(text, measure, 0);
            one.key = hash(one.unit + "|" + one.phrase + "|" + one.passage);
            if (known[one.key] === undefined)
                open.push(one);
            else if (known[one.key])
                yes.push(measure);
        });
        const asked = reach(settings).available ? open.slice(0, batch * batches) : [];
        let done = Promise.resolve();
        for (let from = 0; from < asked.length; from += batch) {
            const some = asked.slice(from, from + batch);
            some.forEach(function (one, index) { one.id = index + 1; });
            done = done.then(function () { return askBatch(some, settings.hosted); }).then(function (found) {
                found.forEach(function (one) { yes.push(one.measure); });
            });
        }
        return done.catch(function (error) {
            omabook.log("The model couldn't be asked: " + (error && error.message ? error.message : error));
        }).then(function () {
            return {measures: yes, asked: asked.length};
        });
    }

    return {confirm: confirm, confirmed: confirmed, candidate: candidate, reach: reach};
})();
