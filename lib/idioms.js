// Idioms: turns of speech that count a unit and measure nothing. Each is the
// words before the phrase, the phrase, and the words after it, as patterns;
// one left out fits anything.
var Idioms = (function () {
    "use strict";

    const list = [
        {before: /\b(go|goes|going|gone|went) the$/, phrase: /^extra mile/},
        {phrase: /^a mile a minute/},
        {before: /\b(a )?miss is as good as$/},
        {before: /\b(stand|stands|stood|standing|stick|sticks|stuck|sticking) out$/, phrase: /^a mile/},
        {before: /\b(see|sees|saw|seen|spot|spots|spotted|smell|smells|smelled|smelt|tell)\b.*$/, phrase: /^a mile$/, after: /^off\b/},
        {before: /\b(run|runs|ran|running)$/, phrase: /^a mile$/, after: /^(from )?$|^(rather|than|if|when|at the)\b/},
        {before: /\bby$/, phrase: /^a mile$/},
        {phrase: /^a million miles/, after: /^(away|from|off)\b/},
        {before: /\b(give|gives|gave|giving|given|budge|budged|budging|yield|yields|yielded|move|moved|shift|shifted|every|not)( (him|her|them|me|us|you|not|even))?$/,
         phrase: /^(an|one) inch$/},
        {phrase: /^(an|one) inch$/, after: /^(and (he|she|they|you) will|of (his|her|my|their|your|its) life)\b/},
        {before: /\bwithin$/, phrase: /^(an|one) inch of (his|her|my|their|your) life/},
        {phrase: /^(a|one) pound$/, after: /^of flesh\b/},
        {phrase: /^(ten[- ]foot)$/, after: /^(barge ?)?pole\b/},
        {phrase: /^ten[- ]gallon$/, after: /^hats?\b/},
        {phrase: /[- ]league$/, after: /^(boots?|strides?)\b/},
        {before: /\bthe whole$/, phrase: /^nine yards/},
        {phrase: /^six feet$/, after: /^under\b/},
        {phrase: /^(one|a) foot$/, after: /^(in|on|into|onto|out of|against|upon) (the|his|her|my|their|a|each) (door|grave|camp|past|other|stirrup|step|stair|rail|ladder|threshold|floor|ground)\b/},
        {phrase: /^(one|a) foot$/, after: /^(in front of|before|after) the other\b/},
        {phrase: /^(a|one|a few) paces?$/, before: /\b(at|keep|kept|set|sets|setting)$/},
        {phrase: /^(a|one) yard$/, after: /^of ale\b/},
        {before: /\bmany$/, phrase: /^(a|an) /},
        {before: /\bno$/, phrase: /^one /},
        // The feet of verse, a centipede's, and soldiers on foot.
        {before: /\b(sonnet|verses?|stanzas?|hexameter|pentameter|iambic|metrical|poem)\b.*\b(of|has|have|had)$/, phrase: /(feet|foot)$/},
        {before: /\b(centipede|millipede)\b/, phrase: /feet$/},
        {before: /\bhorse and$/, phrase: /foot$/}
    ];

    // Whether the phrase is a turn of speech: `before` and `after` are the
    // words around it, in lower case.
    function holds(phrase, before, after) {
        return list.some(function (idiom) {
            return (!idiom.before || idiom.before.test(before)) && (!idiom.phrase || idiom.phrase.test(phrase))
                && (!idiom.after || idiom.after.test(after));
        });
    }

    return {holds: holds};
})();
