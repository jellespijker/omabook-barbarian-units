// Tokens: a book's text cut into words, numbers and marks, each with its
// place in the text. A word is read without its soft hyphens, but keeps its
// place, so what is marked is the words exactly as `library.text` gives them.
var Tokens = (function () {
    "use strict";

    // A figure, a word (with apostrophes inside it), a fraction sign, or any
    // other character by itself. No \p{...}: Omabook's engine never matches it.
    const pattern = /(\d+(?:[.,]\d+)*)|([A-Za-zÀ-ɏ­]+(?:['’][A-Za-z­]+)*)|([¼-¾⅐-⅞])|(\S)/g;
    const hyphens = {"-": true, "‐": true, "‑": true};

    // A paragraph's tokens: [{type: "number" | "word" | "fraction" | "mark",
    // raw, low (a word in lower case), start, end, space (white space before it)}]
    function cut(text) {
        const found = [];
        const regex = new RegExp(pattern.source, "g");
        let match = regex.exec(text);
        let last = 0;
        while (match !== null) {
            const raw = match[0];
            const type = match[1] ? "number" : match[2] ? "word" : match[3] ? "fraction" : "mark";
            found.push({type: type, raw: raw, low: type === "word" ? plain(raw) : raw, start: match.index,
                        end: match.index + raw.length, space: match.index > last});
            last = match.index + raw.length;
            match = regex.exec(text);
        }
        return found;
    }

    function plain(word) { return word.replace(/­/g, "").replace(/’/g, "'").toLowerCase(); }

    // The token at `at`, or an empty one past either end, so callers never
    // have to look whether there is one.
    const none = {type: "", raw: "", low: "", start: -1, end: -1, space: true};
    function at(tokens, index) { return tokens[index] || none; }

    // The word at `at`, in lower case; "" when there is none there.
    function word(tokens, index) {
        const token = at(tokens, index);
        return token.type === "word" ? token.low : "";
    }

    // Whether the token joins its neighbours as a hyphen does ("ten-foot").
    function hyphen(tokens, index) {
        const token = at(tokens, index);
        return hyphens[token.raw] === true && !token.space && !at(tokens, index + 1).space;
    }

    // The index past a hyphen at `index`, if one is there.
    function skipHyphen(tokens, index) { return hyphen(tokens, index) ? index + 1 : index; }

    return {cut: cut, at: at, word: word, hyphen: hyphen, skipHyphen: skipHyphen, plain: plain};
})();
