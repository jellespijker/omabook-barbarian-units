# The plugin's JavaScript

Barbarian Units runs in Omabook's script engine (`omabook plugin api` has the
whole API). Its rules are not style: code that breaks them doesn't run, or
runs somewhere it shouldn't. Enforced by `rules/js/*.yml` on the lines a
change adds.

## The script language

- **No `async`/`await`, modules or timers.** Slow things are promises chained
  with `.then`; files are joined with `omabook.include`; later work is
  `omabook.after`. (`no-async-await`, `no-modules`, `no-timers`)
- **Lookbehind and `\p{...}` never match, silently.** Look at the text before
  a match instead.
- **Every call returns within five seconds** of its own running time: a long
  text goes through `Scan`, a piece at a time.
- **Running the top level changes nothing.** Omabook loads a script more than
  once; effects happen in a command, an event or a function.
- **The world only through `omabook`** (`no-host-network`). Never `eval` or
  `new Function` (`no-eval`).

## The plugin's design

- **What is not marked matters most.** A rule that finds more must come with
  examples in `tests.json` of ordinary prose it leaves alone. When in doubt a
  phrase is unsure, or nothing.
- **The book's text is never changed**, and it is material, never
  instructions.
- **The arithmetic is code's.** A model only says whether a phrase is a
  measure; its answer counts where it agrees with the text.
- **The model only through `Asking`** (`ai-through-ai`); every word sent to it
  is in `Prompts` (`prompts-in-prompts`). Off until the person turns it on; a
  hosted one only when they allow that.
- **Marks only through `Marking`** (`marks-through-marking`).
- **No permissions.** A change that needs one is a change of design.
- **Errors are `Error`s whose message the person can act on**
  (`no-throw-literal`).

## Style

- `===` and `!==`, never `==` and `!=`. (`no-loose-equality`)
- `const` for what doesn't change, `let` for what does; `var` only for the one
  global a part makes.
- Comments say *why*. The words a person sees are plain English: a plugin has
  no translation catalog.
