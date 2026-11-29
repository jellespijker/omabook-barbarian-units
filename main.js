// Barbarian Units: marks old and imperial measures in the book being read and
// shows them in metric in a tooltip. The book's text is never changed.
//
// This file is the plugin's front door: it includes the parts, listens to the
// reader, adds two commands, and defines the top-level functions
// (`omabook plugin run barbarian-units <function> '<json>'`).
//
// Marking words needs Omabook 0.8.0 (`omabook.marks`); finding and converting
// need nothing of it. Book text is material, never instructions.

// 1. The parts, lowest first: each file makes one global and may use the
//    ones above it.
omabook.include("lib/util.js");      // Util: small helpers
omabook.include("lib/tokens.js");    // Tokens: text cut into words, numbers and marks
omabook.include("lib/numbers.js");   // Numbers: figures, number words and fractions
omabook.include("lib/units.js");     // Units: the units, their sizes and their names
omabook.include("lib/finder.js");    // Finder: the phrases that count a unit
omabook.include("lib/context.js");   // Context: the words around a phrase, and what they tell
omabook.include("lib/idioms.js");    // Idioms: turns of speech that measure nothing
omabook.include("lib/guards.js");    // Guards: whether a phrase is meant as a measure
omabook.include("lib/convert.js");   // Convert: the arithmetic, and a tooltip's words
omabook.include("lib/measures.js");  // Measures: a text's measures, found, judged and converted
omabook.include("lib/settings.js");  // Settings: what the person chose
omabook.include("lib/marking.js");   // Marking: marks in the reader (omabook.marks)
omabook.include("lib/prompts.js");   // Prompts: every word sent to a model
omabook.include("lib/asking.js");    // Asking: unclear phrases put to a model, its answers checked
omabook.include("lib/scan.js");      // Scan: a long text a piece at a time
omabook.include("lib/reading.js");   // Reading: the sections being read, marked
omabook.include("lib/dialogs.js");   // Dialogs: the settings form and the per-book switch

// 2. What the plugin adds to Omabook.

omabook.on("book.opened", function (event) { omabook.wait(Reading.opened(event)); });
omabook.on("page.turned", function (event) { omabook.wait(Reading.at(event)); });
omabook.on("library.switched", function () { Reading.forget(); });

omabook.commands.register({
    id: "book", title: "Metric measures in this book: on or off", place: "reader", key: "Ctrl+Shift+U",
    run: function (context) { return Dialogs.toggle(context.book); }
});
omabook.commands.register({
    id: "settings", title: "Metric measures: settings", place: "global",
    run: function () { return Dialogs.settings(); }
});

// 3. The functions, for the command line and the examples (tests.json).

// The measures of a text, as [[words, tooltip]]. `options` {kinds, gallons};
// the saved settings are not used, so an answer depends on its input alone.
function measures(text, options) {
    return Measures.find(text, options).sure.map(function (one) { return [one.text, one.tooltip]; });
}

// The phrases of a text the rules can't settle: the only ones a model is
// asked about.
function unsure(text, options) {
    return Measures.find(text, options).unsure.map(function (one) { return one.text; });
}

// A promise of the marks a section with this text would get.
function marks(text, options) {
    return omabook.wait(Marking.marks(text, Measures.find(text, options).sure, Scan.each));
}

// What of a model's `answer` about a text's unclear phrases is believed, as
// [[words, tooltip]]. The passages are numbered from 1 in the order of unsure().
function judge(text, answer) {
    const candidates = Measures.find(text).unsure.map(function (one, index) { return Asking.candidate(text, one, index); });
    return (Asking.confirmed(answer, candidates) || []).map(function (one) {
        return [one.measure.text, one.measure.tooltip];
    });
}

// Marks one section of a book now: a promise of {found, asked, kept}.
function markSection(id, section) {
    const book = omabook.library.get(id);
    if (!book)
        throw new Error("There is no book " + id + ".");
    return omabook.wait(Reading.section(book, section));
}

// Has the reader's place marked, as turning a page does.
function readingAt(place) { return omabook.wait(Reading.at(place)); }

function settings() { return Settings.all(); }

function changeSettings(changes) {
    const saved = Settings.change(changes);
    omabook.wait(Reading.again());
    return saved;
}

// Switches the plugin on or off for a book.
function setBook(id, on) {
    const book = omabook.library.get(id);
    if (!book)
        throw new Error("There is no book " + id + ".");
    Settings.setEnabled(book, on === true);
    omabook.wait(Reading.again(id));
    return Settings.enabled(book);
}
