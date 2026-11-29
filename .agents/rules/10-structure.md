# Structure: parts in include order

A script plugin has no modules. `main.js` includes each file of `lib/`,
**lowest first**, and each file makes **one global**, named for what it does:

```js
var Units = (function () {
    // ...
    return {read: read, get: get};
})();
```

The order in `main.js` is the dependency order: a part may use the globals of
the parts included before it, never after it. `check_layers.py` checks this,
that every file in `lib/` is included, and that each makes exactly one global.

## Where code goes

| Part | What it is for |
|---|---|
| `Util` | helpers: know nothing of measures |
| `Tokens` | a paragraph cut into words, numbers and marks, each with its place in the text |
| `Numbers` | a quantity as prose writes it: figures, number words, fractions |
| `Units` | the units, their sizes (imperial and US) and the words that name them |
| `Finder` | the phrases that count a unit: compounds, ranges, two sides; says nothing of whether they are meant |
| `Context` | the words around a phrase, and the word lists that say what it is |
| `Idioms` | turns of speech that count a unit and measure nothing |
| `Guards` | **what is a measure**: yes, no, or unsure |
| `Convert` | **all the arithmetic**, rounding and a tooltip's words |
| `Measures` | a text's measures from end to end, paragraph by paragraph |
| `Settings` | what the person chose |
| `Marking` | **the one place that touches `omabook.marks`**: marks that fit their own occurrences |
| `Prompts` | every word sent to a model |
| `Asking` | **the one way to a model**: unclear phrases only, answers checked against the text |
| `Scan` | long work a piece at a time |
| `Reading` | the sections being read, marked |
| `Dialogs` | the form and the messages of the commands |
| `main.js` | the front door: registers events and commands, and the functions the command line calls |

Finding and converting (`Tokens` to `Measures`) use nothing of `omabook`, so
they are tested through `omabook plugin run`. A new part is a new file with
one global, included at the place in the order its dependencies allow.

## When a part needs a later one

The dependency points the wrong way. Move the shared piece into an earlier
part, or have the earlier part take a function as a parameter (as
`Marking.marks` takes `Scan.each`). A use that must stay (it runs only long
after everything is loaded) says so: `// layers-allow: <why>`.
