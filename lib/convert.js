// Convert: a found phrase in metric, in words for its tooltip. All the
// arithmetic is here. A round phrase gives a round answer ("about 30
// metres"); a precise figure keeps its precision.
var Convert = (function () {
    "use strict";

    const hedge = /\b(about|some|nearly|almost|around|roughly|over|under|than|perhaps|maybe|approximately)$/;
    const sized = {pint: true, quart: true, gallon: true, gill: true, bushel: true, fluidOunce: true, ton: true,
                   hundredweight: true};

    // For each base, the metric units from small to large: [from this much
    // of the base, what one is in the base, singular, plural].
    const scales = {
        length: [[0, 0.001, "millimetre", "millimetres"], [0.01, 0.01, "centimetre", "centimetres"],
                 [1, 1, "metre", "metres"], [1000, 1000, "kilometre", "kilometres"]],
        area: [[0, 0.0001, "square centimetre", "square centimetres"], [1, 1, "square metre", "square metres"],
               [10000, 10000, "hectare", "hectares"], [1000000, 1000000, "square kilometre", "square kilometres"]],
        volume: [[0, 0.001, "millilitre", "millilitres"], [1, 1, "litre", "litres"],
                 [1000, 1000, "cubic metre", "cubic metres"]],
        mass: [[0, 0.001, "gram", "grams"], [1, 1, "kilogram", "kilograms"], [1000, 1000, "tonne", "tonnes"]],
        speed: [[0, 1, "km/h", "km/h"]],
        pace: [[0, 1, "metre per second", "metres per second"]]
    };

    function roundTo(value, figures) {
        if (value === 0)
            return 0;
        const place = Math.pow(10, Math.floor(Math.log(Math.abs(value)) / Math.LN10) - figures + 1);
        return Math.round(value / place) * place;
    }

    // A number as prose writes it: "1,600", "1.68".
    function written(value, figures, keep) {
        const size = value === 0 ? 0 : Math.floor(Math.log(Math.abs(value)) / Math.LN10 + 1e-9);
        let digits = value.toFixed(Math.min(10, Math.max(0, figures - size - 1)));
        if (!keep && digits.indexOf(".") >= 0)
            digits = digits.replace(/\.?0+$/, "");
        const parts = digits.split(".");
        parts[0] = parts[0].replace(/\B(?=(\d{3})+$)/g, ",");
        return parts.join(".");
    }

    // The base a phrase converts to, and its values in that base.
    function measured(found, system) {
        const base = found.per === "second" ? "pace" : found.per ? "speed" : Units.get(found.unit).base;
        const values = found.amounts.map(function (parts) {
            return parts.reduce(function (sum, part) {
                const size = Math.pow(Units.si(part.unit, system), found.power);
                return sum + part.value * size;
            }, 0);
        });
        if (found.power > 1)
            return {base: found.power === 2 ? "area" : "volume",
                    values: found.power === 3 ? values.map(function (value) { return value * 1000; }) : values};
        if (found.per && Units.get(found.unit).base === "length") {
            const factor = found.per === "second" ? 1 : 0.001;
            return {base: base, values: values.map(function (value) { return value * factor; })};
        }
        return {base: base, values: values};
    }

    // Whether the phrase says its number closely enough to answer closely.
    function precise(found, before) {
        const quantity = found.quantity;
        if (found.hedged || quantity.vague || quantity.article || hedge.test(before) || Units.get(found.unit).approx)
            return false;
        if (found.amounts[0].length > 1)
            return true;
        return quantity.sig >= (quantity.spelled ? 3 : 2);
    }

    function scale(base, value, unit) {
        const steps = scales[base];
        // Land is told in hectares from a tenth of one on.
        if (unit === "acre" && value >= 1000 && value < 1000000)
            return steps[2];
        let chosen = steps[0];
        steps.forEach(function (step) {
            if (Math.abs(value) >= step[0])
                chosen = step;
        });
        return chosen;
    }

    function celsius(found, exact) {
        const decimals = exact && /\./.test(found.quantity.digits || "") ? 1 : 0;
        const degrees = found.amounts.map(function (parts) {
            const value = (parts[0].value - 32) * 5 / 9;
            return value.toFixed(decimals).replace(/\.0$/, "").replace(/^-(0)$/, "$1");
        });
        return (exact ? "" : "about ") + degrees.join(" to ") + " °C";
    }

    // The tooltip of a found phrase. `before` is the words leading to it (a
    // hedge there rounds the answer); `system` is "imperial" or "us".
    function tooltip(found, before, system) {
        const exact = precise(found, before);
        if (found.unit === "fahrenheit")
            return celsius(found, exact);
        const metric = measured(found, system);
        const figures = exact ? Math.min(6, Math.max(3, found.quantity.sig + 1)) : 2;
        const rounded = metric.values.map(function (value) { return roundTo(value, figures); });
        const step = scale(metric.base, Math.max.apply(null, rounded), found.unit);
        // A height said to the inch keeps its centimetres: "1.80 metres".
        const keep = exact && found.amounts[0].length > 1 && metric.base === "length" && step[1] === 1;
        const numbers = rounded.map(function (value) { return written(value / step[1], figures, keep); });
        const joined = numbers.join(found.join === "by" ? " by " : " to ");
        let said = (exact ? "" : "about ") + joined + " " + (numbers.length === 1 && numbers[0] === "1" ? step[2] : step[3]);
        if (found.square)
            said += " square";
        if (sized[found.unit])
            said += system === "us" ? " (US)" : " (imperial)";
        return said;
    }

    return {tooltip: tooltip};
})();
