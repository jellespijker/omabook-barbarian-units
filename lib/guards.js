// Guards: whether a phrase that counts a unit is meant as a measure: "yes",
// "no", or "unsure" where the words around it don't settle it (only these are
// ever put to a model). What would be wrong to mark matters most: when in
// doubt, a phrase is not marked.
var Guards = (function () {
    "use strict";

    // Before a count of feet: always the body's, or the body's when few.
    const possessors = Util.words("his her my your their its our own");
    const owners = Util.words("both the these those all other");
    const bodyAfter = new RegExp("^(marching|marched|pounding|pounded|running|ran|stamping|stamped|tramping|tramped|shuffling|"
        + "shuffled|pattering|pattered|dangling|dangled|planted|firmly|on the (ground|floor|desk|table|stairs?)|apart on|"
        + "in the (stirrups|air|mud|fire)|and (two )?(hands|arms|legs)|moved|walking|trod|kicked|scraped|thudded|"
        + "rushed|hurried|sounded|clattered|drummed|drumming|tapped|tapping|in (the|a|his|her) bed)\\b");
    // Feet that are heard: "the tramp of a hundred feet".
    const bodyBefore = /\b(echoed (with|to)|(sound|tramp|tread|patter|noise|stamp|stamping|shuffle|shuffling|thunder|clatter) of)( the)?$/;
    const years = Util.words("in since by until till during from of");

    function words(tokens, found) {
        return {
            before: Context.before(tokens, found.from, 8),
            after: Context.after(tokens, found.to, 8, true),
            phrase: tokens.slice(found.from, found.to).map(function (token) { return token.low; }).join(" ")
                .replace(/ - /g, "-"),
            last: Context.before(tokens, found.from, 1)
        };
    }

    // A capital makes a name of it: "Nine Mile Road", "the Yard", "Rod".
    function named(tokens, found) {
        if (found.unit === "fahrenheit")
            return false;
        for (let at = found.at === undefined ? found.to : found.at; at < found.to; at += 1) {
            const token = tokens[at];
            if (token.type === "word" && /^[A-Z]/.test(token.raw) && token.raw !== "US")
                return true;
        }
        return false;
    }

    // "In 1850 miles of track were laid": a year, not a count.
    function year(found, around) {
        const digits = found.quantity.digits;
        return /^(1[5-9]|20)\d\d$/.test(digits || "") && found.plural && years[around.last] === true;
    }

    // Joined to its unit by a hyphen ("a twelve-mile walk"), or with the
    // unit's smaller part said too: only a measure is written so.
    function bound(tokens, found) {
        const joined = found.at !== undefined && Tokens.hyphen(tokens, found.at - 1);
        return joined || found.short || found.named === true || found.join === "by" || found.square === true || Boolean(found.per);
    }

    function shown(around) { return Context.dimension.test(around.after) || Context.leading.test(around.before + " "); }

    // A singular unit followed by a word that says nothing of it: "five foot
    // soldiers", "two stone walls".
    function describes(tokens, found, around) {
        const next = Tokens.at(tokens, found.to);
        return !found.plural && !found.short && found.quantity.value > 1 && next.type === "word"
            && !Context.dimension.test(around.after) && !/^(and|or|in|of|but|when|tall|high|he|she|it|they|i|we)$/.test(next.low);
    }

    function small(found) {
        return found.quantity.article === true || (found.amounts[0].length === 1 && found.quantity.value <= 4);
    }

    // The rules for each sense a unit has (Units).
    const senses = {
        strong: function (tokens, found, around) {
            if (Context.abstract.test(around.after))
                return "no";
            if (!found.quantity.article)
                return "yes";
            // "a square mile" is never a turn of speech; "a mile" may be, and
            // so may "a pint" unless it says of what.
            if (found.power > 1 || found.hedged || bound(tokens, found) || Context.substance.test(around.after))
                return "yes";
            const base = Units.get(found.unit).base;
            if (base === "area")
                return /^of\b/.test(around.after) ? "yes" : "unsure";
            return base === "length" && shown(around) ? "yes" : "unsure";
        },
        // A change of so many degrees converts otherwise: left alone.
        temperature: function (tokens, found, around) {
            return Context.changeBefore.test(around.before) || Context.changeAfter.test(around.after) ? "no" : "yes";
        },
        body: function (tokens, found, around) {
            const foot = found.unit === "foot";
            if (found.power > 1 || bound(tokens, found))
                return "yes";
            const theirs = possessors[around.last] || (owners[around.last] && small(found)) || around.last === "on";
            if (foot && (theirs || bodyAfter.test(around.after) || bodyBefore.test(around.before)))
                return "no";
            if (describes(tokens, found, around))
                return "unsure";
            return !small(found) || shown(around) || Context.substance.test(around.after) ? "yes" : "unsure";
        },
        counted: function (tokens, found, around) {
            if (bound(tokens, found))
                return "yes";
            if (describes(tokens, found, around))
                return "no";
            return !small(found) || shown(around) ? "yes" : "unsure";
        },
        context: function (tokens, found, around) {
            if (bound(tokens, found) && !describes(tokens, found, around))
                return "yes";
            if (describes(tokens, found, around))
                return "no";
            return shown(around) && !/^of\b/.test(around.after) ? "yes" : "unsure";
        },
        weighed: function (tokens, found, around) {
            if (Context.moneyAfter.test(around.after))
                return "no";
            const weighed = Context.heavyBefore.test(around.before) || Context.heavyAfter.test(around.after);
            if (found.short || found.named === true || weighed)
                return "yes";
            if (Context.moneyBefore.test(around.before) || Context.abstract.test(around.after))
                return "no";
            const joined = Tokens.hyphen(tokens, found.at - 1);
            if (Context.substance.test(around.after) || (joined && Context.heavyThing.test(around.after)))
                return "yes";
            return "unsure";
        },
        stone: function (tokens, found, around) {
            const weighed = Context.heavyBefore.test(around.before) || Context.heavyAfter.test(around.after);
            if (found.named === true || weighed || Context.substance.test(around.after))
                return "yes";
            const next = Tokens.at(tokens, found.to);
            const noun = next.type === "word" && !/^(and|or|but|when|now|then|he|she|i)$/.test(next.low);
            return noun || found.quantity.article ? "no" : "unsure";
        },
        ton: function (tokens, found, around) {
            if (Context.abstract.test(around.after))
                return "no";
            if (!found.quantity.article)
                return "yes";
            return Context.substance.test(around.after) || Context.heavyAfter.test(around.after) ? "yes" : "no";
        }
    };

    // "each one inches closer": one never counts several, so that is a verb.
    function verb(found) { return found.quantity.spelled && found.quantity.value === 1 && found.plural && !found.join; }

    function judge(tokens, found) {
        const around = words(tokens, found);
        if (named(tokens, found) || verb(found) || year(found, around) || Idioms.holds(around.phrase, around.before, around.after))
            return "no";
        return senses[Units.get(found.unit).sense](tokens, found, around);
    }

    return {judge: judge};
})();
