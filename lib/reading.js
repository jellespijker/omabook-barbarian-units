// Reading: the sections of the book being read, marked: the one on the page
// and the next, once each, one at a time.
var Reading = (function () {
    "use strict";

    // The formats of pages that are pictures, which Omabook doesn't mark.
    const unmarked = Util.words("pdf cbz cbr cb7 cbt");
    // Sections marked since the script was loaded or a setting changed.
    let done = Object.create(null);
    // The rules' marking, and the model's after it: a slow model never holds
    // up the marks of the next section.
    let queue = Promise.resolve();
    let models = Promise.resolve();
    let changes = 0;
    let told = false;

    // Whether a book can be marked: in English, with words to mark, and not
    // switched off for it.
    function markable(book) {
        if (!book || !Settings.enabled(book))
            return false;
        const language = Util.text(book.language).toLowerCase();
        const formats = Object.keys(Util.object(book.files));
        const pages = formats.length > 0 && formats.every(function (format) { return unmarked[format.toLowerCase()]; });
        return !pages && (!language || /^(en|eng|english)\b/.test(language));
    }

    // A promise of {found, kept} once `measures` are the section's marks.
    function put(job, measures) {
        return Marking.marks(job.text, measures, Scan.each).then(function (marks) {
            // A setting changed meanwhile: these marks are of the old one.
            if (job.started !== changes)
                return {found: 0, kept: 0};
            return {found: marks.length, kept: Marking.set(job.book, job.number, marks)};
        });
    }

    // A promise of the section marked as the rules have it: {job, result}.
    function ruled(book, number) {
        const job = {book: book.id, number: number, settings: Settings.all(), started: changes,
                     text: omabook.library.text(book.id, number)};
        return Scan.measures(job.text, job.settings).then(function (found) {
            job.found = found;
            return put(job, found.sure).then(function (result) { return {job: job, result: result}; });
        });
    }

    // A promise of {found, asked, kept}, once the unsure phrases were put to a
    // model and what it confirmed is marked too.
    function refined(marked) {
        const job = marked.job;
        return Asking.confirm(job.text, job.found.unsure, job.settings).then(function (more) {
            const done = more.measures.length === 0 ? Promise.resolve(marked.result)
                : put(job, job.found.sure.concat(more.measures));
            return done.then(function (result) {
                return {found: result.found, kept: result.kept, asked: more.asked};
            });
        });
    }

    // A promise of {found (marks made), asked (phrases put to a model), kept
    // (what Omabook kept)} for one section.
    function section(book, number) { return ruled(book, number).then(refined); }

    // Marks a section after those asked for before it.
    function later(book, number) {
        const key = book.id + ":" + number;
        if (done[key])
            return;
        done[key] = true;
        function failed(error) {
            delete done[key];
            omabook.log("Section " + number + " of book " + book.id + " isn't marked: "
                + (error && error.message ? error.message : error));
            return null;
        }
        const marked = queue.then(function () { return ruled(book, number); }).catch(failed);
        queue = marked;
        models = Promise.all([marked, models]).then(function (both) {
            return both[0] ? refined(both[0]) : null;
        }).catch(failed);
    }

    // The reader is at `place` ({id, section, sections}): that section and the
    // next are marked.
    function at(place) {
        place = Util.object(place);
        const book = place.id ? omabook.library.get(place.id) : null;
        if (!markable(book))
            return Promise.resolve();
        if (!Marking.available()) {
            if (!told)
                omabook.say(Marking.needs);
            told = true;
            return Promise.resolve();
        }
        const sections = [place.section];
        if (place.section + 1 < place.sections)
            sections.push(place.section + 1);
        sections.forEach(function (number) { later(book, number); });
        return Promise.all([queue, models]);
    }

    // A book opened may have changed since: its sections are marked anew.
    function opened(place) {
        const book = Util.object(place).id + ":";
        Object.keys(done).forEach(function (key) {
            if (key.indexOf(book) === 0)
                delete done[key];
        });
        return at(place);
    }

    // Forgets what was marked, takes the marks of `book` away (all when none
    // is given), and marks the page being read anew.
    function again(book) {
        done = Object.create(null);
        changes += 1;
        Marking.clear(book);
        return at(omabook.reader.current());
    }

    function forget() {
        done = Object.create(null);
        changes += 1;
    }

    return {at: at, opened: opened, section: section, again: again, forget: forget, markable: markable};
})();
