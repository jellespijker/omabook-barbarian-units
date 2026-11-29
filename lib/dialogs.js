// Dialogs: what the commands ask the person and say to them.
var Dialogs = (function () {
    "use strict";

    const captions = {length: "Length (inches, feet, yards, fathoms, rods, ells, cubits)",
                      distance: "Distance and speed (miles, leagues, furlongs, paces)", area: "Area (acres, square feet)",
                      volume: "Volume (pints, quarts, gallons, bushels)", weight: "Weight (ounces, pounds, stone, tons)",
                      temperature: "Temperature (Fahrenheit)"};

    function fields(settings) {
        return [
            {id: "kinds", label: "Show in metric", type: "multi", value: settings.kinds,
             choices: Measures.kinds.map(function (kind) { return {value: kind, label: captions[kind]}; })},
            {id: "gallons", label: "Gallons, pints and tons", type: "choice", value: settings.gallons,
             choices: [{value: "imperial", label: "Imperial (British)"}, {value: "us", label: "US"}]},
            {id: "model", label: "Ask the AI about unclear phrases", type: "toggle", value: settings.model,
             help: "Only phrases the rules can't settle, with the words around them, go to the model chosen in Omabook's settings."},
            {id: "hosted", label: "Also when that model is hosted by someone else", type: "toggle", value: settings.hosted,
             when: {model: true}, help: "Otherwise those phrases only go to a model on your own computers."}
        ];
    }

    function settings() {
        return omabook.ui.form({title: "Barbarian Units", accept: "Save", fields: fields(Settings.all())}).then(function (answers) {
            if (!answers)
                return null;
            const saved = Settings.change(answers);
            return Reading.again().then(function () { return saved; });
        });
    }

    // Switches a book on or off (the one given, else the one being read).
    function toggle(id) {
        const current = omabook.reader.current();
        const book = omabook.library.get(id || (current && current.id) || 0);
        if (!book)
            throw new Error("Open a book first, or select one.");
        const on = !Settings.enabled(book);
        Settings.setEnabled(book, on);
        const done = Reading.again(book.id);
        omabook.say(!Marking.available() ? Marking.needs
            : "Metric measures are " + (on ? "on" : "off") + " for " + book.title + ".");
        return done.then(function () { return on; });
    }

    return {settings: settings, toggle: toggle};
})();
