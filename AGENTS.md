# AGENTS.md — Omabook Barbarian Units

Barbarian Units is a plugin for Omabook, developed in the
[omabook-workspace](https://github.com/jellespijker/omabook-workspace), the main workspace for Omabook
and its plugins (it holds the shared Kanban board, labels and milestones). Work from there:
`omabook-workspace/omabook-barbarian-units/`, or the worktree `herdr-kanban claim` gives you. Read the
workspace's `AGENTS.md` first.

- The design is [#1](https://github.com/jellespijker/omabook-barbarian-units/issues/1); use the words in
  [GLOSSARY.md](GLOSSARY.md) (phrase, measure, unsure phrase, guard, idiom, round and precise, mark) and
  add a term there when one is settled.
- Marking needs Omabook 0.8.0's `omabook.marks` (jellespijker/omabook#313). Finding and converting need
  nothing of it.
- Every commit names a GitHub issue of this repository (`(#1)`), or another as `jellespijker/omabook#313`.
- [omabook-notebooks](https://github.com/jellespijker/omabook-notebooks) is where this harness comes from.

JavaScript for Omabook's script engine (`main.js`, `lib/`), the examples (`tests.json`), and Python
tests. No view and no permissions.

## The harness

Every edit and commit is checked: the script language's rules and the plugin's design (ast-grep,
`rules/js/`), the parts' include order, ruff, file-size and complexity budgets, secrets, and an issue
number in the commit message. Only what a change adds is judged. **Read the rule that applies before you
write the code**:

| Rule | When it applies |
|---|---|
| [.agents/rules/00-harness.md](.agents/rules/00-harness.md) | What runs when, and what to do when a check is wrong |
| [.agents/rules/10-structure.md](.agents/rules/10-structure.md) | Adding a part, or using one part from another |
| [.agents/rules/20-plugin-javascript.md](.agents/rules/20-plugin-javascript.md) | Any JavaScript |
| [.agents/rules/30-size-and-complexity.md](.agents/rules/30-size-and-complexity.md) | Growing a file or a function |

Once per clone: `uvx pre-commit install`. Before handing work in: `bin/check`. Never skip the hooks
(`--no-verify`) and never edit a baseline by hand.

## Testing

```bash
python3 tests/run.py     # tests.json, marking and the model; needs omabook on the PATH, or OMABOOK=/path/to/omabook
```

Everything runs in a scratch folder. `tests.json` holds the examples, one case each
(`{name, run, arguments, expect}`, the shape `omabook plugin test` takes, jellespijker/omabook#314);
`expect` is the exact answer. A phrase wrongly marked or missed gets a case before it is fixed.
Marking is tested with a stand-in for `omabook.marks` (`tests/standin.js`), and the model against a
stand-in server on this computer (`tests/fakeserver.py`); nothing is sent anywhere else. On an Omabook
older than `plugin.json` asks for, the tests lower the version in their copy; on 0.8.0 they also set
marks through Omabook itself.

A change someone using the plugin would notice gets a line in `CHANGELOG.md` under *Unreleased*.
