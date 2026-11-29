# Barbarian Units

A plugin for [Omabook](https://github.com/jellespijker/omabook), the ebook library and reader for Omarchy.
It marks every measure in old or imperial units in the book you are reading and shows it in metric in a
tooltip: "a hundred feet high" shows "about 30 metres". The book's text is never changed.

**It needs Omabook 0.8.0 or newer**, the first version in which a plugin can mark words
([jellespijker/omabook#313](https://github.com/jellespijker/omabook/issues/313)). An older Omabook does not
load it, and says so.

## Install

```bash
omabook plugin add jellespijker/omabook-barbarian-units
```

Or press `P` in Omabook and `I` to install. It asks for **no permissions**.

## What it marks

| In the book | Tooltip |
|---|---|
| a hundred feet | about 30 metres |
| 5.5 feet | 1.68 metres |
| 6'2" | 1.88 metres |
| 70 °F | about 21 °C |
| twenty-five miles | about 40 kilometres |
| half a pound of butter | about 230 grams |
| weighed twelve stone ten | 80.7 kilograms |
| two or three miles | about 3.2 to 4.8 kilometres |
| six by eight feet | about 1.8 by 2.4 metres |
| a gallon of ale | about 4.5 litres (imperial) |

- **Units.** Inch, foot, yard, fathom, rod, cubit, ell; mile, nautical mile, furlong, league, pace, miles an
  hour; acre, square and cubic measures; ounce, pound, stone, hundredweight, ton; fluid ounce, gill, pint,
  quart, gallon, bushel; degrees Fahrenheit.
- **Numbers.** Figures ("1,000", "5½"), words ("a hundred and fifty", "five-and-twenty", "a dozen", "half
  a", "a mile and a half", "a couple of"), ranges and "a mile or two".
- **Answers.** A round phrase gets a round answer, told with "about"; a precise figure keeps its precision.
  The old units that never had one size (league, pace, cubit, ell) are always "about". A league is three
  miles.

## What it leaves alone

Marking something that is no measure is worse than missing one, so when the words around a phrase don't
settle it, nothing is marked.

- Idioms: "cold feet", "go the extra mile", "give an inch", "within an inch of his life", "a ten-foot pole".
- Money: "the pound sterling", "five hundred pounds a year". A pound or a stone is a weight only where
  something says so: "weighed", "in weight", "of sugar", ounces.
- Bodies and things: "on her own two feet", "a stone wall", "five stone steps", "lightning rods".
- Names and titles: "Rod", "Scotland Yard", "Nine Mile Road", "Twenty Thousand Leagues". A phrase whose unit
  has a capital is never marked.
- Changes of temperature ("rose by 30 °F"), the feet of verse, "horse and foot".
- Vague or no counts: "miles ahead", "a few hundred yards", "in the yard", "a pint" on its own.
- Anything already metric, degrees that don't say Fahrenheit, and "5 in" for inches (only "5 ft 2 in").

It reads English: a book that says it is in another language is left alone, and so are PDFs and comics,
which Omabook does not mark.

## Using it

Open a book and read: the chapter on the page and the next one are marked as you go. Point at a mark, or tap
it, to see the metric measure.

| Command | Key | What it does |
|---|---|---|
| Metric measures in this book: on or off | `Ctrl+Shift+U` | Switches the plugin off or on for the open book |
| Metric measures: settings | | The settings below |

| Setting | To start with | |
|---|---|---|
| Show in metric | all | Length, distance and speed, area, volume, weight, temperature |
| Gallons, pints and tons | imperial | Or US: also fluid ounces, gills, quarts, bushels and hundredweights |
| Ask the AI about unclear phrases | off | See below |
| Also when that model is hosted by someone else | off | |

## The optional model

Everything above works with no AI. Switched on, a model (the quick one chosen in Omabook's settings) is
asked about **unclear phrases only**, such as "That will be twelve pounds, sir" or "a pint".

- **What is sent:** each such phrase with up to 160 characters either side, at most 40 each time a section
  is marked, and a passage only once. Nothing else of the book.
- **Where:** your own computers only, unless you allow a hosted model both here and in Omabook's settings.
  With the AI off, nothing is sent.
- **What is believed:** the model only names the phrase, the number and the unit. An answer counts only when
  the phrase is in the passage, over the phrase asked about, with the same unit and the number the plugin
  itself read there. So a model (or a book that tries to instruct it) can only have an unclear phrase marked
  or not; it never writes a tooltip, and all conversion is the plugin's own code.

## For developers

```bash
omabook plugin run barbarian-units measures '["It is ten miles off."]'   # [["ten miles", "about 16 kilometres"]]
omabook plugin run barbarian-units unsure '["Give him a pint."]'         # what a model would be asked about
python3 tests/run.py                                                    # everything, in a scratch folder
```

`tests.json` holds the examples, most of them of what must be left alone. [AGENTS.md](AGENTS.md) says how the
parts are laid out and what checks a change.

## Licence

MIT; see [LICENSE](LICENSE).
