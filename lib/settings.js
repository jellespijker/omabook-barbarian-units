// Settings: what the person chose: the kinds of measure, which gallons and
// pints, the books it is off for, and whether a model may be asked.
var Settings = (function () {
    "use strict";

    // Everything as it is until the person says otherwise: no model is asked.
    function all() {
        const kinds = omabook.settings.get("kinds", Measures.kinds);
        return {
            kinds: Measures.kinds.filter(function (kind) { return Util.list(kinds).indexOf(kind) >= 0; }),
            gallons: omabook.settings.get("gallons", "imperial") === "us" ? "us" : "imperial",
            model: omabook.settings.get("model", false) === true,
            hosted: omabook.settings.get("hosted", false) === true,
            off: Util.list(omabook.settings.get("off", []))
        };
    }

    function checked(changes) {
        if (changes.kinds !== undefined) {
            const unknown = Util.list(changes.kinds).filter(function (kind) { return Measures.kinds.indexOf(kind) < 0; });
            if (!Array.isArray(changes.kinds) || unknown.length > 0)
                throw new Error("The kinds of measure are: " + Measures.kinds.join(", ") + ".");
        }
        if (changes.gallons !== undefined && changes.gallons !== "us" && changes.gallons !== "imperial")
            throw new Error("Gallons and pints are \"imperial\" or \"us\".");
    }

    // Keeps what `changes` says of {kinds, gallons, model, hosted}.
    function change(changes) {
        changes = Util.object(changes);
        checked(changes);
        ["kinds", "gallons"].forEach(function (key) {
            if (changes[key] !== undefined)
                omabook.settings.set(key, changes[key]);
        });
        ["model", "hosted"].forEach(function (key) {
            if (changes[key] !== undefined)
                omabook.settings.set(key, changes[key] === true);
        });
        return all();
    }

    // A book is named by what it is called on every computer.
    function key(book) { return String(Util.object(book).global_id || Util.object(book).id || ""); }

    function enabled(book) { return all().off.indexOf(key(book)) < 0; }

    function setEnabled(book, on) {
        const off = all().off.filter(function (one) { return one !== key(book); });
        omabook.settings.set("off", on ? off : off.concat([key(book)]));
    }

    return {all: all, change: change, enabled: enabled, setEnabled: setEnabled};
})();
