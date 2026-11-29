// Numbers: a quantity as prose writes it, read from the tokens at a place:
// figures ("1,000", "5½"), number words ("a hundred and fifty", "five and
// twenty"), fractions ("half a", "three quarters of a") and the article of
// "a mile". It reads numbers only; units are Units'.
var Numbers = (function () {
    "use strict";

    const ones = {one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9};
    const teens = {ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16,
                   seventeen: 17, eighteen: 18, nineteen: 19};
    const tens = {twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90};
    const large = {thousand: 1000, million: 1000000, billion: 1000000000};
    const groups = {dozen: 12, score: 20};
    const signs = {"½": 0.5, "¼": 0.25, "¾": 0.75, "⅓": 1 / 3, "⅔": 2 / 3, "⅛": 0.125,
                   "⅜": 0.375, "⅝": 0.625, "⅞": 0.875};

    function small(word) { return ones[word] || teens[word] || tens[word] || 0; }

    function isNumberWord(word) {
        return small(word) > 0 || word === "hundred" || large[word] !== undefined || groups[word] !== undefined;
    }

    function isArticle(word) { return word === "a" || word === "an"; }

    // How many significant figures a whole number or a decimal says: the
    // zeros that end a whole number say nothing.
    function significant(digits) {
        const bare = digits.replace(/,/g, "");
        const trimmed = bare.indexOf(".") >= 0 ? bare.replace(".", "") : bare.replace(/0+$/, "");
        return Math.max(1, trimmed.replace(/^0+/, "").length);
    }

    // Adds a word below a hundred to the number read so far: false when it
    // can't follow it ("five six").
    function addSmall(state, word) {
        const value = small(word);
        const rest = state.current % 100;
        const unitAfterTen = value < 10 && rest >= 20 && rest % 10 === 0;
        // "five and twenty": the tens after the ones.
        if (rest !== 0 && !unitAfterTen && !state.reversed)
            return false;
        state.current += value;
        state.reversed = false;
        state.big = false;
        return true;
    }

    function addGroup(state, word) {
        if (state.current <= 0)
            return false;
        if (word === "hundred") {
            if (state.current >= 100)
                return false;
            state.current *= 100;
        } else if (large[word] !== undefined) {
            state.total += state.current * large[word];
            state.current = 0;
        } else if (groups[word] !== undefined && state.total === 0) {
            state.current *= groups[word];
        } else {
            return false;
        }
        state.big = true;
        return true;
    }

    function addWord(state, word) { return small(word) > 0 ? addSmall(state, word) : addGroup(state, word); }

    // Where the next word of the same number is, after the one that ends
    // before `index`, or -1: "twenty-five", "a hundred and fifty".
    function following(tokens, index, state) {
        if (Tokens.hyphen(tokens, index) && isNumberWord(Tokens.word(tokens, index + 1)))
            return index + 1;
        const and = Tokens.skipHyphen(tokens, index);
        if (Tokens.word(tokens, and) !== "and")
            return and === index && isNumberWord(Tokens.word(tokens, index)) ? index : -1;
        const next = Tokens.skipHyphen(tokens, and + 1);
        const word = Tokens.word(tokens, next);
        if (state.big && small(word) > 0)
            return next;
        // "between five and twenty miles" is a range, not twenty-five.
        state.reversed = state.total === 0 && state.current < 10 && tens[word] !== undefined && !state.between;
        return state.reversed ? next : -1;
    }

    // The number words at `index`: {value, next, sig, spelled: true}, or null.
    function words(tokens, index) {
        const state = {total: 0, current: 0, big: false, reversed: false,
                       between: Tokens.word(tokens, index - 1) === "between"};
        let at = index;
        const after = Tokens.word(tokens, at + 1);
        if (isArticle(Tokens.word(tokens, at)) && (after === "hundred" || large[after] !== undefined || groups[after] !== undefined)) {
            state.current = 1;
            at += 1;
        }
        let end = -1;
        while (at >= 0 && addWord(state, Tokens.word(tokens, at))) {
            end = at + 1;
            at = following(tokens, end, state);
        }
        const value = state.total + state.current;
        return end < 0 || value <= 0 ? null : {value: value, next: end, sig: significant(String(value)), spelled: true};
    }

    // A figure's value, or null for what only looks like one ("5,5", "2.5.1").
    function figureValue(raw) {
        if (!/^(\d{1,3}(,\d{3})+|\d+)(\.\d+)?$/.test(raw))
            return null;
        return Number(raw.replace(/,/g, ""));
    }

    // "1/2" at `index`, as its value and where it ends, or null.
    function slashed(tokens, index) {
        const top = Tokens.at(tokens, index);
        const slash = Tokens.at(tokens, index + 1);
        const bottom = Tokens.at(tokens, index + 2);
        if (top.type !== "number" || !/^[\/⁄]$/.test(slash.raw) || slash.space || bottom.type !== "number" || bottom.space)
            return null;
        const value = Number(top.raw) / Number(bottom.raw);
        return value > 0 && value < 1 ? {value: value, next: index + 3} : null;
    }

    // Whether the figure at `index` is part of something else: a price, a
    // number in a name ("A4"), a time, a coordinate.
    function attached(tokens, index) {
        const before = Tokens.at(tokens, index - 1);
        if (Tokens.at(tokens, index).space || !before.raw)
            return /^[$£€#]$/.test(before.raw);
        return before.type === "word" || before.type === "number" || /^[$£€#.,:\/°]$/.test(before.raw);
    }

    function figure(tokens, index) {
        const token = Tokens.at(tokens, index);
        if (token.type === "fraction")
            return {value: signs[token.raw], next: index + 1, sig: 1, spelled: false};
        if (token.type !== "number" || attached(tokens, index))
            return null;
        const part = slashed(tokens, index);
        if (part)
            return {value: part.value, next: part.next, sig: 2, spelled: false};
        const value = figureValue(token.raw);
        if (value === null)
            return null;
        const found = {value: value, next: index + 1, sig: significant(token.raw), spelled: false,
                       digits: token.raw.replace(/,/g, "")};
        const sign = Tokens.at(tokens, index + 1);
        const rest = sign.type === "fraction" ? {value: signs[sign.raw], next: index + 2}
            : slashed(tokens, index + 1);
        if (rest) {
            found.value += rest.value;
            found.next = rest.next;
            found.sig += 1;
        }
        return found;
    }

    // "and a half", "and a quarter", "and three quarters" at `index`, or null.
    function andFraction(tokens, index) {
        if (Tokens.word(tokens, index) !== "and" && !Tokens.hyphen(tokens, index))
            return null;
        let at = Tokens.word(tokens, index) === "and" ? Tokens.skipHyphen(tokens, index + 1) : index + 1;
        if (Tokens.word(tokens, at) === "and")
            at = Tokens.skipHyphen(tokens, at + 1);
        const first = Tokens.word(tokens, at);
        const second = Tokens.word(tokens, Tokens.skipHyphen(tokens, at + 1));
        const end = Tokens.skipHyphen(tokens, at + 1) + 1;
        if (first === "a" && (second === "half" || second === "quarter"))
            return {value: second === "half" ? 0.5 : 0.25, next: end};
        return first === "three" && second === "quarters" ? {value: 0.75, next: end} : null;
    }

    // The article after a fraction ("half a", "a quarter of an"), skipped.
    function pastArticle(tokens, index) {
        const at = Tokens.skipHyphen(tokens, index);
        return isArticle(Tokens.word(tokens, at)) ? Tokens.skipHyphen(tokens, at + 1) : at;
    }

    function fractionOf(value, tokens, index) {
        const next = pastArticle(tokens, index);
        // "half a dozen", "half a hundred": the fraction of a number.
        const group = Tokens.word(tokens, next);
        const times = group === "hundred" ? 100 : groups[group] || large[group] || 0;
        return times > 0 ? {value: value * times, next: next + 1, sig: 1, spelled: true}
            : {value: value, next: next, sig: 1, spelled: true};
    }

    // A fraction in words at `index`: "half a", "a half", "a quarter of a",
    // "three quarters of an".
    function worded(tokens, index) {
        let at = index;
        let first = Tokens.word(tokens, at);
        if (first === "half")
            return fractionOf(0.5, tokens, at + 1);
        if (first !== "a" && first !== "three" && first !== "quarter")
            return null;
        if (first !== "quarter")
            at = Tokens.skipHyphen(tokens, at + 1);
        const second = Tokens.word(tokens, at);
        if (first === "a" && second === "half")
            return fractionOf(0.5, tokens, at + 1);
        const quarter = (first === "three" && second === "quarters") || (first !== "three" && second === "quarter");
        const of = Tokens.skipHyphen(tokens, at + 1);
        if (!quarter || Tokens.word(tokens, of) !== "of" || !isArticle(Tokens.word(tokens, of + 1)))
            return null;
        return fractionOf(first === "three" ? 0.75 : 0.25, tokens, of + 1);
    }

    // The quantity at `index`: {value, next, sig (significant figures),
    // spelled, article, vague, digits}, or null.
    function read(tokens, index) {
        const first = Tokens.word(tokens, index);
        if (first === "a" && Tokens.word(tokens, index + 1) === "couple") {
            const of = Tokens.word(tokens, index + 2) === "of" ? index + 3 : index + 2;
            return {value: 2, next: of, sig: 1, spelled: true, vague: true};
        }
        const part = worded(tokens, index);
        if (part)
            return part;
        const found = figure(tokens, index) || words(tokens, index);
        if (found) {
            const rest = andFraction(tokens, found.next);
            if (rest) {
                found.value += rest.value;
                found.next = rest.next;
                found.sig += 1;
            }
            return found;
        }
        return isArticle(first) ? {value: 1, next: index + 1, sig: 1, spelled: true, article: true} : null;
    }

    // Whether the quantity can't start at `index`, being the middle of
    // something longer: "twenty-odd-five", "five point five".
    function middle(tokens, index) {
        const before = Tokens.at(tokens, index - 1);
        if (Tokens.hyphen(tokens, index - 1))
            return true;
        return before.low === "point" && isNumberWord(Tokens.word(tokens, index - 2));
    }

    return {read: read, andFraction: andFraction, middle: middle, isNumberWord: isNumberWord};
})();
