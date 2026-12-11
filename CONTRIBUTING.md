# Contributing to Gitropolis

Thanks for your interest in improving Gitropolis. This is a small,
zero-dependency project, so contributions of all sizes — a typo fix, a better
error message, a new test — are welcome.

## Ground rules

- Be kind. By participating you agree to follow the
  [Code of Conduct](CODE_OF_CONDUCT.md).
- Keep the project dependency-free. The CLI, browser engine, and generated
  reports must run with vanilla Node.js 18+ and vanilla browser APIs only.
- Generated reports must stay fully offline and self-contained: no CDN links,
  no network calls from a generated city.

## Getting set up

You need Node.js 18 or newer. There is nothing to install.

```bash
git clone https://github.com/Feynman-13/gitropolis.git
cd gitropolis
node bin/gitropolis.js --help
node --test tests/
```

The test suite must pass before a pull request can be merged. When you change
behavior, add a test that covers it.

## Project layout

- `bin/gitropolis.js` — the command-line entry point
- `index.js` — the public programmatic API
- `lib/` — analysis, layout, and rendering internals
- `docs/city-engine.js` — a verbatim copy of `lib/city-engine.js` used by the
  online page. **If you change the engine, update both copies.**
- `docs/online.html` — the self-contained browser page
- `tests/` — Node's built-in test runner
- `demo/`, `examples/` — a pre-generated city and usage walkthroughs

`SPEC.md` is the shared build contract. Do not change it as part of a normal
pull request; discuss contract changes with the maintainers first.

## Making a change

1. Fork the repository and create a branch for your change.
2. Make a focused change and add or update tests.
3. Run `node --test tests/` and confirm it passes.
4. If you touch the browser engine, verify both the CLI output and the online
   page still render correctly offline.
5. Open a pull request describing **what** changed and **why**. Small, focused
   pull requests are easier to review and merge.

## Reporting bugs

Open an issue with the Gitropolis version, Node.js version, the command you
ran, what you expected, and what happened. If the bug involves a specific
repository, include a minimal reproducer. For security problems, follow
[SECURITY.md](SECURITY.md) instead of opening a public issue.

## Documentation and examples

Documentation fixes are just as valuable as code fixes. If you clarify a
confusing sentence, add a missing CLI flag, or contribute an example for a new
kind of repository, that helps everyone. Keep prose clear and honest — avoid
claims about popularity or usage that we cannot verify.

## License

By contributing, you agree that your contributions are licensed under the
project's [MIT License](LICENSE).
