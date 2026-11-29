// Scan: a long text gone through a piece at a time, a moment apart, so no
// call of the script runs near its five seconds.
var Scan = (function () {
    "use strict";

    const piece = 12000;

    // Where each piece of `text` starts and ends: whole paragraphs, or whole
    // sentences of a paragraph longer than a piece.
    function pieces(text) {
        const found = [];
        let from = 0;
        while (from < text.length) {
            let to = Math.min(text.length, from + piece);
            if (to < text.length) {
                const slice = text.slice(from, to);
                const line = slice.lastIndexOf("\n");
                const sentence = slice.lastIndexOf(". ");
                const stop = line > 0 ? line : sentence > 0 ? sentence + 1 : slice.lastIndexOf(" ");
                if (stop > 0)
                    to = from + stop + 1;
            }
            found.push([from, to]);
            from = to;
        }
        return found;
    }

    // A promise of what `step(item)` answers for each item, one a moment.
    function each(items, step) {
        return new Promise(function (resolve, reject) {
            const answers = [];
            function next() {
                if (answers.length === items.length) {
                    resolve(answers);
                    return;
                }
                try {
                    answers.push(step(items[answers.length]));
                } catch (error) {
                    reject(error);
                    return;
                }
                omabook.after(1, next);
            }
            next();
        });
    }

    // A promise of {sure, unsure} of the whole text, as Measures.find answers.
    function measures(text, options) {
        return each(pieces(text), function (bounds) {
            const found = Measures.find(text.slice(bounds[0], bounds[1]), options);
            [found.sure, found.unsure].forEach(function (list) {
                list.forEach(function (one) {
                    one.start += bounds[0];
                    one.end += bounds[0];
                });
            });
            return found;
        }).then(function (all) {
            return {
                sure: all.reduce(function (list, one) { return list.concat(one.sure); }, []),
                unsure: all.reduce(function (list, one) { return list.concat(one.unsure); }, [])
            };
        });
    }

    return {pieces: pieces, each: each, measures: measures};
})();
