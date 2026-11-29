// Context: the words around a phrase, and the lists of those that say what it
// is: a measure's dimension, a weight, money, an idiom.
var Context = (function () {
    "use strict";

    // Up to `count` words before the token at `index`, and after it, within
    // the sentence: a mark that ends one stops them. As one string each.
    function before(tokens, index, count) {
        const found = [];
        for (let at = index - 1; at >= 0 && found.length < count; at -= 1) {
            if (/^[.!?;:]$/.test(tokens[at].raw))
                break;
            if (tokens[at].type === "word" || tokens[at].type === "number" || tokens[at].raw === "£")
                found.unshift(tokens[at].low);
        }
        return found.join(" ");
    }

    // After the phrase; `pause` true also stops at a comma or a quote.
    function after(tokens, index, count, pause) {
        const found = [];
        const stop = pause ? /^[.!?;:,"'()‘’“”—–]$/ : /^[.!?;:]$/;
        for (let at = index; at < tokens.length && found.length < count; at += 1) {
            if (stop.test(tokens[at].raw))
                break;
            if (tokens[at].type === "word" || tokens[at].type === "number")
                found.push(tokens[at].low);
        }
        return found.join(" ");
    }

    // After a unit, words that only a measure goes on with.
    const dimension = new RegExp("^(high|long|deep|wide|tall|thick|broad|square|across|distant|away|off|apart|back|backwards?|"
        + "behind|ahead|below|above|beneath|further|farther|higher|lower|deeper|longer|wider|taller|thicker|shorter|"
        + "from|beyond|north|south|east|west|north(east|west)|south(east|west)|or (so|more|less)|"
        + "in (height|length|width|depth|diameter|circumference|breadth|thickness)|"
        + "(down|up) (the|a|an|river|stream|hill)|to the (north|south|east|west|left|right)|"
        + "(under|over) (the|his|her|my|their|our|its) |nearer|closer|forward|forwards|of (the )?(road|river|water|snow|mud|sand|cloth))\\b");

    // Before a number, words that lead up to a measure.
    const leading = new RegExp("\\b(within|walked|walking|ran|rode|swam|marched|travelled|traveled|drove|sailed|covered|crawled|fell|"
        + "dropped|rose|measures|measured|measuring|height of|length of|depth of|width of|distance of|for (about |nearly |some )?|"
        + "(about|nearly|almost|roughly|another|some|than) )$");

    const stuff = "(water|snow|rain|mud|sand|earth|soil|clay|ice|ale|beer|bitter|porter|stout|cider|wine|rum|gin|brandy|whisky|"
        + "whiskey|milk|cream|oil|petrol|gasoline|paraffin|blood|tea|coffee|vinegar|butter|flour|sugar|salt|meat|beef|"
        + "pork|mutton|bacon|ham|cheese|bread|rice|oats|corn|wheat|barley|potatoes|apples|tobacco|gold|silver|iron|lead|"
        + "copper|coal|powder|gunpowder|candles|nails|paint|paper|sausages|steak|fish|fruit|honey|lard|suet|raisins|cherries|"
        + "stone|rock|steel|timber|hay|grain|cargo|dynamite|explosives|cement|concrete|ore|salmon|turf|cloth|silk|linen|ribbon|rope)";

    // "of butter", "of the best coffee".
    const substance = new RegExp("^of (the |their |his |her |my |our )?(best |fresh |good |finest |pure |salt |hot |cold |warm |"
        + "boiling |new |raw |solid )?" + stuff + "\\b");

    // What nobody weighs or pours: "an ounce of sense".
    const abstract = new RegExp("^of (the |their |his |her |my |our |common )?(sense|truth|courage|pity|mercy|strength|energy|"
        + "decency|compassion|proof|evidence|doubt|fat on|fun|work|trouble|stuff|money|paperwork|homework|things|paper work|"
        + "prevention|cure|flesh|luck|pride|patience|common sense|sympathy|charm|malice|love|resistance|bricks)\\b");

    const heavyAfter = /^(in weight|heavy|heavier|lighter|overweight|underweight|of weight|in (his|her|my) (socks|stockings))\b/;
    const heavyBefore = new RegExp("\\b(weigh|weighs|weighed|weighing|weight of|weight is|weight was|tipped the scales at)"
        + "( (him|her|it|them|me|in at|about|nearly|almost|some|around|over|under|only|just|at least|at|least|roughly|barely|"
        + "a good|well over|fully|more than|less than|no more than|a mere|exactly))*$");
    // What a weight is said of before its noun: "a ten-pound salmon".
    const heavyThing = new RegExp("^(weight|weights|baby|bag|sack|salmon|trout|pike|carp|fish|ham|hammer|sledgehammer|ball|shot|"
        + "dumbbell|joint|loaf|parcel|package|box|tin|stone|rock|bomb|shell|gun|cannon|cheese|turkey|roast)\\b");

    const moneyAfter = new RegExp("^(sterling|notes?|coins?|a (year|week|month|quarter|day|head|time|piece)|per |each|apiece|in (cash|gold|"
        + "notes|silver|debt|money|wages|rent)|((and|or) )?[a-z-]+ shillings?|shillings?|reward|bet|wager|fine|cheque|"
        + "of (money|debt|income|his money|her money|my money))\\b");
    const moneyBefore = new RegExp("(£|\\b(pay|pays|paid|paying|cost|costs|owe|owes|owed|lend|lent|borrow|borrowed|price|priced|"
        + "sum|worth|penny|earn|earns|earned|spent|spend|fined|salary|wage|wages|rent|income|fortune|bet|offered|charge|charged|"
        + "save|saved|raise|raised)\\b)");

    // Degrees something went up or down by, not a temperature.
    const changeBefore = new RegExp("\\b(by|difference of|drop of|rise of|fall of|change of|range of|variation of|dropped|rose|"
        + "fell|risen|fallen|climbed|increased|decreased)( (about|some|nearly|almost|another|fully|a further))?$");
    const changeAfter = /^(colder|warmer|hotter|cooler|difference|drop|rise|change)\b/;

    return {changeBefore: changeBefore, changeAfter: changeAfter, before: before, after: after, dimension: dimension, leading: leading, substance: substance, abstract: abstract,
            heavyAfter: heavyAfter, heavyBefore: heavyBefore, heavyThing: heavyThing, moneyAfter: moneyAfter,
            moneyBefore: moneyBefore};
})();
