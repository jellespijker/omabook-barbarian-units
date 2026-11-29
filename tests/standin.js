// A stand-in for `omabook.marks` (Omabook 0.8.0), added to the copy of the
// plugin the tests run: it keeps what it is given in the plugin's settings,
// where the tests read it back, and puts nothing in any book.
Marking.use({
    set: function (book, section, marks) {
        const all = omabook.settings.get("standin", {});
        all[book + ":" + section] = marks;
        omabook.settings.set("standin", all);
        return marks.length;
    },
    list: function (book, section) { return omabook.settings.get("standin", {})[book + ":" + section] || []; },
    clear: function (book) {
        const all = omabook.settings.get("standin", {});
        Object.keys(all).forEach(function (key) {
            if (book === undefined || key.indexOf(book + ":") === 0)
                delete all[key];
        });
        omabook.settings.set("standin", all);
    }
});

function standinMarks() { return omabook.settings.get("standin", {}); }
