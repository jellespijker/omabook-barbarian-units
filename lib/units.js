// Units: the old and imperial units there are, what each is in metric, and
// the words that name one at a place in the tokens.
var Units = (function () {
    "use strict";

    // `si` is the unit in metres, square metres, litres, kilograms or (speed)
    // kilometres an hour; a pair where an imperial and a US measure differ.
    // `approx`: the old measure never had one length. `sense` says how much
    // the words around it must show before it is a measure (Guards).
    const units = {
        inch: {kind: "length", base: "length", si: 0.0254, sense: "strong"},
        foot: {kind: "length", base: "length", si: 0.3048, sense: "body"},
        yard: {kind: "length", base: "length", si: 0.9144, sense: "body"},
        fathom: {kind: "length", base: "length", si: 1.8288, sense: "strong"},
        rod: {kind: "length", base: "length", si: 5.0292, sense: "context"},
        cubit: {kind: "length", base: "length", si: 0.4572, approx: true, sense: "strong"},
        ell: {kind: "length", base: "length", si: 1.143, approx: true, sense: "counted"},
        mile: {kind: "distance", base: "length", si: 1609.344, sense: "strong"},
        nauticalMile: {kind: "distance", base: "length", si: 1852, sense: "strong"},
        furlong: {kind: "distance", base: "length", si: 201.168, sense: "strong"},
        league: {kind: "distance", base: "length", si: 4828.032, approx: true, sense: "counted"},
        pace: {kind: "distance", base: "length", si: 0.762, approx: true, sense: "counted"},
        mph: {kind: "distance", base: "speed", si: 1.609344, sense: "strong"},
        acre: {kind: "area", base: "area", si: 4046.8564224, sense: "strong"},
        ounce: {kind: "weight", base: "mass", si: 0.028349523125, sense: "strong"},
        pound: {kind: "weight", base: "mass", si: 0.45359237, sense: "weighed"},
        stone: {kind: "weight", base: "mass", si: 6.35029318, sense: "stone"},
        hundredweight: {kind: "weight", base: "mass", si: {imperial: 50.80234544, us: 45.359237}, sense: "strong"},
        ton: {kind: "weight", base: "mass", si: {imperial: 1016.0469088, us: 907.18474}, sense: "ton"},
        longTon: {kind: "weight", base: "mass", si: 1016.0469088, sense: "strong"},
        shortTon: {kind: "weight", base: "mass", si: 907.18474, sense: "strong"},
        fluidOunce: {kind: "volume", base: "volume", si: {imperial: 0.0284130625, us: 0.0295735295625}, sense: "strong"},
        gill: {kind: "volume", base: "volume", si: {imperial: 0.1420653125, us: 0.11829411825}, sense: "strong"},
        pint: {kind: "volume", base: "volume", si: {imperial: 0.56826125, us: 0.473176473}, sense: "strong"},
        quart: {kind: "volume", base: "volume", si: {imperial: 1.1365225, us: 0.946352946}, sense: "strong"},
        gallon: {kind: "volume", base: "volume", si: {imperial: 4.54609, us: 3.785411784}, sense: "strong"},
        bushel: {kind: "volume", base: "volume", si: {imperial: 36.36872, us: 35.23907016688}, sense: "strong"},
        fahrenheit: {kind: "temperature", base: "temperature", si: 1, sense: "temperature"}
    };

    // word: [unit, plural, abbreviation (read after figures only)]
    const forms = Object.create(null);

    function name(unit, singular, plural, abbreviations) {
        if (singular)
            forms[singular] = {id: unit, plural: false};
        if (plural)
            forms[plural] = {id: unit, plural: true};
        (abbreviations || []).forEach(function (word) { forms[word] = {id: unit, plural: false, short: true}; });
    }

    name("inch", "inch", "inches");
    name("foot", "foot", "feet", ["ft"]);
    name("yard", "yard", "yards", ["yd", "yds"]);
    ["fathom", "rod", "cubit", "ell", "mile", "furlong", "league", "pace", "acre", "gill", "pint", "quart", "bushel",
     "ton"].forEach(function (unit) { name(unit, unit, unit + "s"); });
    name("ounce", "ounce", "ounces", ["oz"]);
    name("pound", "pound", "pounds", ["lb", "lbs"]);
    // Only the singular is a weight: "stones" are stones.
    name("stone", "stone", "");
    name("hundredweight", "hundredweight", "hundredweights", ["cwt"]);
    name("gallon", "gallon", "gallons", ["gal", "gals"]);
    name("mph", "", "", ["mph"]);

    // The words that make another unit of the one after them.
    const before = {
        nautical: {mile: "nauticalMile"}, sea: {mile: "nauticalMile"}, fluid: {ounce: "fluidOunce"},
        fl: {ounce: "fluidOunce"}, long: {ton: "longTon"}, short: {ton: "shortTon"}
    };
    const powers = {square: 2, sq: 2, cubic: 3, cu: 3};
    // Words that may stand between a number and its unit.
    const between = Util.words("good full whole more odd");

    function si(id, system) {
        const value = units[id].si;
        return typeof value === "number" ? value : value[system === "us" ? "us" : "imperial"];
    }

    // The index past the full stop of an abbreviation ("sq.", "fl.").
    function pastStop(tokens, index) {
        const stop = Tokens.at(tokens, index);
        return stop.raw === "." && !stop.space ? index + 1 : index;
    }

    // "°F", "℉", "degrees Fahrenheit", "70 Fahrenheit".
    function temperature(tokens, index, spelled) {
        const token = Tokens.at(tokens, index);
        let at = index;
        if (token.raw === "℉")
            return {id: "fahrenheit", power: 1, at: at, next: at + 1, plural: true};
        const degrees = token.raw === "°" || token.low === "degrees" || token.low === "degree";
        if (degrees)
            at += 1;
        const scale = Tokens.at(tokens, at);
        const named = scale.low === "fahrenheit" && (degrees || !spelled);
        if (!named && !(degrees && scale.raw === "F"))
            return null;
        return {id: "fahrenheit", power: 1, at: index, next: at + 1, plural: true};
    }

    // The word at `index` as a unit's form, read with the word before it where
    // that makes another unit ("nautical miles"): {id, plural, short, next}.
    function formAt(tokens, index) {
        const prefix = before[Tokens.word(tokens, index)];
        if (prefix) {
            const at = Tokens.skipHyphen(tokens, pastStop(tokens, index + 1));
            const form = forms[Tokens.word(tokens, at)];
            if (form && prefix[form.id])
                return {id: prefix[form.id], plural: form.plural, short: false, next: at + 1};
        }
        const form = forms[Tokens.word(tokens, index)];
        return form ? {id: form.id, plural: form.plural, short: form.short === true, next: index + 1} : null;
    }

    // The unit named at `index`, after a quantity: {id, power (2 of "square
    // feet"), at (its first token), next, plural, short}, or null.
    function read(tokens, index, spelled) {
        let at = Tokens.skipHyphen(tokens, index);
        const warm = temperature(tokens, at, spelled);
        if (warm)
            return warm;
        const first = at;
        if (between[Tokens.word(tokens, at)])
            at = Tokens.skipHyphen(tokens, at + 1);
        const power = powers[Tokens.word(tokens, at)] || 1;
        if (power > 1)
            at = Tokens.skipHyphen(tokens, pastStop(tokens, at + 1));
        const form = formAt(tokens, at);
        // An abbreviation follows figures only; only a length is squared.
        if (!form || (form.short && spelled) || (power > 1 && units[form.id].base !== "length"))
            return null;
        return {id: form.id, power: power, at: first, next: form.next, plural: form.plural, short: form.short};
    }

    function get(id) { return units[id]; }

    return {read: read, get: get, si: si, pastStop: pastStop};
})();
