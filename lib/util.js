// Util: small helpers that know nothing of measures.
var Util = (function () {
    "use strict";

    function object(value) { return value !== null && typeof value === "object" && !Array.isArray(value) ? value : {}; }

    function list(value) { return Array.isArray(value) ? value : []; }

    function text(value) { return typeof value === "string" ? value : ""; }

    // A set of the words in a string, to ask whether a word is one of them.
    function words(string) {
        const set = Object.create(null);
        string.split(/\s+/).forEach(function (word) {
            if (word)
                set[word] = true;
        });
        return set;
    }

    return {object: object, list: list, text: text, words: words};
})();
