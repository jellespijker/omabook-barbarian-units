// Finder: where a text says how much of an old or imperial unit: the phrase,
// its numbers and its units. Whether it is meant as a measure is Guards'.
var Finder = (function () {
    "use strict";

    const feet = /^['’′]$/;
    const inches = /^["”″]$/;
    const joiners = {or: "range", to: "range", "-": "range", "–": "range", by: "by", x: "by", "×": "by"};
    // The smaller unit that may follow a larger one: [it, how many make one].
    const smaller = {foot: ["inch", 12], stone: ["pound", 14], pound: ["ounce", 16]};
    const afterBare = Util.words("tall high in and but");

    // "6'2\"" at `index`: feet and inches by their signs.
    function primes(tokens, index) {
        const first = Tokens.at(tokens, index);
        const mark = Tokens.at(tokens, index + 1);
        const second = Tokens.at(tokens, index + 2);
        if (first.type !== "number" || !feet.test(mark.raw) || mark.space || second.type !== "number")
            return null;
        let end = index + 3;
        let more = 0;
        if (Tokens.at(tokens, end).type === "fraction") {
            more = Numbers.read(tokens, end).value;
            end += 1;
        }
        const close = Tokens.at(tokens, end);
        const twice = feet.test(close.raw) && feet.test(Tokens.at(tokens, end + 1).raw);
        if (close.space || !(inches.test(close.raw) || twice))
            return null;
        const whole = /^[1-8]$/.test(first.raw) && /^(\d|1[01])$/.test(second.raw);
        // After a degree sign these are minutes and seconds of an arc.
        if (!whole || /^[°.,:\d]$/.test(Tokens.at(tokens, index - 1).raw))
            return null;
        const amounts = [[{unit: "foot", value: Number(first.raw)}, {unit: "inch", value: Number(second.raw) + more}]];
        return {from: index, to: end + (twice ? 2 : 1), amounts: amounts, join: "", unit: "foot", power: 1,
                quantity: {value: Number(first.raw), sig: 2, spelled: false}, short: true, plural: false};
    }

    // The smaller unit's amount after a larger one: "five feet three inches",
    // "six foot two", "twelve stone ten". Answers {amount, next, named} or null.
    function remainder(tokens, index, unit) {
        const pair = smaller[unit.id];
        if (!pair || unit.power > 1)
            return null;
        let at = Units.pastStop(tokens, index);
        if (!unit.short && at > index)
            return null;
        if (Tokens.word(tokens, at) === "and")
            at += 1;
        const quantity = Numbers.read(tokens, at);
        if (!quantity || quantity.article || quantity.value >= pair[1])
            return null;
        const named = Units.read(tokens, quantity.next, quantity.spelled);
        const amount = {unit: pair[0], value: quantity.value};
        if (named && named.id === pair[0])
            return {amount: amount, next: named.next, named: true};
        // "in" is an inch only after "ft".
        if (unit.short && pair[0] === "inch" && Tokens.word(tokens, quantity.next) === "in")
            return {amount: amount, next: quantity.next + 1, named: true};
        return bare(tokens, at, quantity, unit) ? {amount: amount, next: quantity.next} : null;
    }

    // A remainder without its unit, where nothing else could be meant.
    function bare(tokens, at, quantity, unit) {
        if (unit.id === "pound" || Tokens.word(tokens, at - 1) === "and" || quantity.value % 1 !== 0)
            return false;
        const next = Tokens.at(tokens, quantity.next);
        const tall = next.low === "tall" || next.low === "high";
        if (unit.id === "foot" && unit.plural && !tall)
            return false;
        return next.type !== "word" || afterBare[next.low] === true;
    }

    // "and a half" after the unit: "a mile and a half".
    function half(tokens, index) {
        const rest = Numbers.andFraction(tokens, index);
        if (!rest || Units.read(tokens, rest.next, true))
            return null;
        return rest;
    }

    // What the unit's words go on to say: a smaller unit, a half, "or two",
    // a speed, a second side.
    function extend(tokens, found, unit) {
        const first = found.amounts[found.amounts.length - 1][0];
        const rest = half(tokens, found.to);
        if (rest) {
            first.value += rest.value;
            found.quantity.article = false;
            found.to = rest.next;
            found.quantity.sig += 1;
            return;
        }
        const small = found.join ? null : remainder(tokens, found.to, unit);
        if (small) {
            found.amounts[0].push(small.amount);
            found.to = small.next;
            found.named = small.named === true;
            return;
        }
        if (!another(tokens, found, first))
            speed(tokens, found, unit);
        side(tokens, found, unit);
    }

    // "a mile or two", "a mile or so".
    function another(tokens, found, first) {
        if (Tokens.word(tokens, found.to) !== "or")
            return false;
        const word = Tokens.word(tokens, found.to + 1);
        if (word === "so") {
            found.hedged = true;
        } else if (word === "two" && first.value < 2 && !Units.read(tokens, found.to + 2, true)) {
            found.amounts.push([{unit: first.unit, value: 2}]);
            found.quantity.article = false;
            found.hedged = true;
            found.join = "range";
        } else {
            return false;
        }
        found.to += 2;
        return true;
    }

    // "sixty miles an hour", "ten feet per second".
    function speed(tokens, found, unit) {
        const first = Tokens.word(tokens, found.to);
        const second = Tokens.word(tokens, found.to + 1);
        const time = (first === "an" && second === "hour") || (first === "per" && (second === "hour" || second === "second"))
            || (first === "a" && second === "second");
        if (!time || found.power > 1 || Units.get(unit.id).base !== "length")
            return;
        found.per = second;
        found.to += 2;
    }

    // "ten feet square", and "ten feet by twelve" with the unit said once.
    function side(tokens, found, unit) {
        if (found.join || found.per || found.power > 1 || Units.get(unit.id).base !== "length")
            return;
        const word = Tokens.word(tokens, found.to);
        if (word === "square") {
            found.square = true;
            found.to += 1;
            return;
        }
        if (word !== "by")
            return;
        const second = Numbers.read(tokens, found.to + 1);
        if (!second || second.article || Units.read(tokens, second.next, second.spelled))
            return;
        // "ten feet by one of the doors" names no second side.
        const next = Tokens.at(tokens, second.next);
        if (next.type === "word" && !/^(deep|wide|high|long|tall|broad|thick|in)$/.test(next.low))
            return;
        found.amounts.push([{unit: unit.id, value: second.value}]);
        found.join = "by";
        found.to = second.next;
    }

    // The second number of "two or three miles", "six by eight feet".
    function second(tokens, index, quantity) {
        const at = quantity.next;
        const word = Tokens.at(tokens, at).low;
        const between = word === "and" && Tokens.word(tokens, index - 1) === "between";
        const join = between ? "range" : joiners[word];
        if (!join || quantity.vague)
            return null;
        const next = Numbers.read(tokens, at + 1);
        if (!next || next.article || (join === "range" && next.value <= quantity.value))
            return null;
        return {quantity: next, join: join};
    }

    function negative(tokens, index) {
        const sign = Tokens.at(tokens, index - 1);
        const minus = sign.low === "minus" || (/^[-−]$/.test(sign.raw) && sign.space && !Tokens.at(tokens, index).space);
        return minus ? index - 1 : -1;
    }

    // The measure that starts with a number at `index`, or null.
    function counted(tokens, index) {
        const quantity = Numbers.read(tokens, index);
        if (!quantity)
            return null;
        const pair = second(tokens, index, quantity);
        let unit = pair ? Units.read(tokens, pair.quantity.next, pair.quantity.spelled) : null;
        const joined = unit !== null;
        if (!joined)
            unit = Units.read(tokens, quantity.next, quantity.spelled);
        if (!unit)
            return null;
        const values = joined ? [quantity.value, pair.quantity.value] : [quantity.value];
        const found = {from: index, to: unit.next, unit: unit.id, power: unit.power, at: unit.at, quantity: quantity,
                       short: unit.short === true, plural: unit.plural, join: joined ? pair.join : "",
                       amounts: values.map(function (value) { return [{unit: unit.id, value: value}]; })};
        if (joined)
            quantity.sig = Math.max(quantity.sig, pair.quantity.sig);
        extend(tokens, found, unit);
        return signed(tokens, found);
    }

    // A minus sign belongs to a temperature; before anything else it is not a
    // number the plugin understands.
    function signed(tokens, found) {
        const sign = negative(tokens, found.from);
        if (sign < 0)
            return found;
        if (found.unit !== "fahrenheit" || found.join)
            return null;
        found.amounts[0][0].value = -found.amounts[0][0].value;
        found.from = sign;
        return found;
    }

    // Every phrase of `text` that counts a unit, in order: {start, end, text,
    // amounts (one list of {unit, value} for each number, larger unit first),
    // join ("range", "by"), unit, power, per, square, quantity, from, to}.
    function find(text, tokens) {
        const found = [];
        for (let index = 0; index < tokens.length; index += 1) {
            const one = Numbers.middle(tokens, index) ? null : primes(tokens, index) || counted(tokens, index);
            if (!one)
                continue;
            one.start = tokens[one.from].start;
            one.end = tokens[one.to - 1].end;
            one.text = text.slice(one.start, one.end);
            found.push(one);
            index = one.to - 1;
        }
        return found;
    }

    return {find: find};
})();
