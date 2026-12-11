<!-- Banner and screenshot paths; replace the screenshot once one is generated. -->
![Gitropolis banner](assets/banner.svg)

# Gitropolis

**Your codebase is a city. Explore it.**

![MIT license](https://img.shields.io/badge/license-MIT-blue.svg) ![Node.js 18+](https://img.shields.io/badge/node-18%2B-green.svg) ![zero dependencies](https://img.shields.io/badge/dependencies-none-brightgreen.svg)

Gitropolis turns a Git repository into a living isometric city and writes it to
one self-contained HTML file that works offline. Files become buildings,
directories become districts, commits become traffic and a time machine, and
your most prolific contributors become landmarks.

It is a zero-dependency Node.js 18+ command-line tool. There is also a
[browser page](#explore-on-the-web) for public GitHub repositories and a
[GitHub Action](#github-action) for generating cities in CI.

![A Gitropolis city rendered from a repository](assets/screenshot.png)

## Features

- **A city from your repo, in one file.** The generated HTML inlines all CSS,
  JavaScript, and data. No server, no CDN, no network access needed to explore.
- **Readable structure.** Building height tracks lines of code, color tracks
  language, and top-level directories become districts. Dense doc/asset
  directories become parks.
- **History you can see.** A time slider grows the city commit by commit, and
  animated traffic reflects how busy each district has been.
- **People, not just files.** The top contributors get landmarks with names and
  commit counts in their tooltips.
- **Explore naturally.** Drag to pan, scroll to zoom, hover for tooltips, click
  a building for file details and its last commit. Search, focus a district,
  switch day/night themes, and take an auto tour.
- **More than HTML.** Emit a static SVG poster and the raw city JSON alongside
  the report.
- **No dependencies.** Vanilla Node.js and vanilla browser APIs only. Nothing
  to install beyond Node itself.

## Quickstart

You need Node.js 18 or newer. Nothing else.

```bash
npx gitropolis . -o city.html --poster city.svg --open
```

That analyzes the repository in the current directory, writes `city.html` and
`city.svg`, and opens the report in your browser. The HTML file is fully
offline — copy it anywhere or send it to someone.

Point it at another repository by passing a path:

```bash
npx gitropolis ../my-project -o my-project-city.html
```

## CLI flags

```
gitropolis [repo] -o <file> [options]
```

`[repo]` defaults to the current directory.

| Flag | Description | Default |
| ---- | ----------- | ------- |
| `-o, --output <file>` | Output path for the self-contained HTML report. | `city.html` |
| `--poster <file>` | Also write a static SVG poster of the city. | none |
| `--json <file>` | Also write the raw city data as JSON. | none |
| `--theme day\|night` | Initial theme of the generated report. | `day` |
| `--since <date>` | Only consider commits on or after this date for the time machine. | all history |
| `--exclude <glob>` | Skip matching paths; repeatable and comma-separated. Supports `*`, `**`, `?` and directory names. | none |
| `--max-buildings <n>` | Cap the number of buildings by lines of code. | `1200` |
| `--districts <n>` | Cap the number of districts shown. | `24` |
| `--open` | Open the generated report in your browser when done. | off |
| `-h, --help` | Show help and exit. | — |
| `-v, --version` | Show the version and exit. | — |

Exit codes: `0` on success, `1` for a usage error, and `2` if analysis fails.

## What the generated report contains

`city.html` is a single portable file. It contains the rendered city plus a
small toolbar:

- a **theme toggle** (day/night),
- a **traffic toggle** for the animated commute dots,
- a **time slider** from 0–100% that rebuilds the city as it grew,
- an **auto tour** button that flies through the districts, plus **Record** to
  save an 8-second WebM of the tour,
- a **search** box that finds a file or district, and
- a **fit city** button that frames the whole map.

Hovering a building shows a tooltip; clicking it opens a side panel with the
file's path, language, lines of code, commit count, contributors, and last
commit. A small "Made with Gitropolis" footer links back to the project.

The optional `--poster` file is a static SVG snapshot — useful in READMEs,
slide decks, and CI artifacts. The optional `--json` file is the raw city
object, handy for debugging or building your own visualization.

### Programmatic API

The package exports its building blocks, so you can generate cities from your
own scripts. The main exports are `analyze`, `layout`, `renderHtml`,
`renderPoster`, `collectGitData`, and `run`.

```js
const fs = require('node:fs');
const { collectGitData, layout, renderHtml, renderPoster } = require('gitropolis');

// Collect repository data, then turn it into a laid-out city.
const data = collectGitData('.', { since: '2025-01-01' });
const city = layout(data, { maxBuildings: 800 });

// Render the portable report and a static poster.
fs.writeFileSync('city.html', renderHtml(city, { theme: 'night' }));
fs.writeFileSync('city.svg', renderPoster(city));
fs.writeFileSync('city.json', JSON.stringify(city, null, 2));
```

The `city` object follows the versioned data contract in `SPEC.md`, so it can
be inspected, transformed, or fed to another renderer.

### GitHub Action

Generate a city in CI and keep it as an artifact:

```yaml
name: Build city
on: [push]

jobs:
  city:
    runs-on: ubuntu-latest
    permissions:
      contents: read
    steps:
      - uses: actions/checkout@v4
        with:
          fetch-depth: 0 # full history gives the time machine more to work with
      - name: Generate the city
        uses: Feynman-13/gitropolis@v1
      - name: Save the report
        uses: actions/upload-artifact@v4
        with:
          name: city
          path: city.html
```

Inputs mirror the CLI flags: `repo-path`, `output`, `poster`, `json`, `theme`,
`since`, and `max-buildings`. See `action.yml` in the repository for the full
list and defaults. Checking out with full history is recommended because a
shallow clone has very little history for the time machine to show.

## Explore on the web

- **Landing page:** <https://feynman-13.github.io/gitropolis/>
- **Live demo city:** <https://feynman-13.github.io/gitropolis/demo/city.html>
- **Browser generator for public GitHub repos:**
  <https://feynman-13.github.io/gitropolis/online.html>

The online page takes an `owner/repo` name and builds a city from the GitHub
REST API with no backend. It also supports `?repo=owner/name` links and a
"Copy share link" button. Its numbers come from API metadata rather than a
local clone — see the [accuracy note](#how-the-numbers-work) below.

## Examples

The [examples directory](examples/README.md) walks through pointing Gitropolis
at well-known open-source repositories and at your own projects, including
tips on full history versus shallow clones and what to look for in the output.
A ready-made snapshot lives in [`demo/`](demo/README.md).

## How the numbers work

We would rather be precise than impressive:

- **Lines of code in CLI reports** are counted from the **working tree** — the
  files as they exist when you run the tool. History is used for traffic and
  growth, not to rebuild every historical version of every file.
- **Lines of code in the browser page** are estimated from GitHub API blob
  **sizes**. There is no local clone and no per-line history there, so treat
  building heights in that view as an approximation.
- We do not display or claim star counts, user counts, or endorsements we do
  not actually have. This project grows through useful software and word of
  mouth, not manufactured numbers.

## FAQ

**Do I need to install anything?**
No. Gitropolis needs Node.js 18 or newer and has no runtime dependencies.
`npx` fetches the CLI when you first run it.

**Does the generated HTML need the internet?**
No. CSS, JavaScript, and city data are all inlined, and the page makes no
network calls. You can open it on a plane.

**Why is my time machine empty or short?**
The time slider is built from commit history. Shallow clones (`--depth 1`) and
repositories with very few commits produce little history. Use a full clone or
adjust `--since`.

**Can I hide generated or vendored files?**
Yes: `gitropolis . -o city.html --exclude "dist/**,node_modules/**,*.lock"`.
Patterns are matched against tracked repo-relative paths; a plain directory name
excludes its whole subtree.

**How are building heights and colors decided?**
Height scales with lines of code in the working tree, clamped to a readable
range. Color comes from the detected language. The largest files get a slightly
bigger footprint so they stand out.

**How many buildings are shown?**
By default up to 1200, chosen by lines of code. When a district is truncated,
a synthetic "+N more files" building stands in for the rest. Use
`--max-buildings` to change the cap.

**Can I use it on a private repository?**
Yes, with the CLI on a local clone. The online page uses GitHub's public REST
API and therefore only works for public repositories.

**Why does the browser version look different from the CLI version?**
They use different inputs. The CLI reads a real local repository; the browser
page reads API metadata and estimates LOC from file sizes. Both produce the
same data shape, but the browser view is necessarily approximate.

**Does it work on Windows, macOS, and Linux?**
Yes. It is plain Node.js and standard browser APIs. Paths are handled by
Node's standard library.

**Can I embed the city on a website?**
Yes. The generated file is self-contained and can be served as-is or embedded
in an iframe; the [landing page](docs/index.html) embeds the demo that way.

**Something looks wrong. What should I do?**
Open an issue with your command, Node.js version, and a minimal reproducer.
For security problems, follow [SECURITY.md](SECURITY.md) instead.

## Contributing

Contributions are welcome — bug reports, documentation fixes, and small pull
requests included. See [CONTRIBUTING.md](CONTRIBUTING.md) for setup, testing,
and pull request guidelines. Please follow the
[Code of Conduct](CODE_OF_CONDUCT.md).

## License

[MIT](LICENSE) © 2026 Feynman-13.
