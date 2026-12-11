# Demo

This directory holds a pre-generated Gitropolis city used on the project's
landing page and GitHub Pages site.

## Contents

- `city.html` — a single self-contained, offline HTML file. Open it directly in
  a browser; it loads no external scripts, styles, fonts, or images. This is
  the file embedded in the landing page's "See it in action" section.
- `poster.svg` — a static SVG poster of the same city, when present.
- `city.json` — the raw city data, when present, useful for inspecting the
  shape described in `SPEC.md`.

## Viewing it

Open `city.html` in any modern browser. Drag to pan, scroll to zoom, hover a
building for a tooltip, click for details, and use the toolbar to toggle the
theme and traffic or scrub the time slider.

A hosted copy is available at
<https://feynman-13.github.io/gitropolis/demo/city.html>.

## Regenerating it

The demo is a snapshot of a real repository at a point in time. To refresh it
from a local checkout of the repository it depicts:

```bash
npx gitropolis <path-to-repo> -o demo/city.html \
  --poster demo/poster.svg --json demo/city.json
```

Keep the generated files small enough to commit comfortably. If a source
repository is very large, use `--max-buildings` and `--since` to bound the
output. Commit the regenerated files so the landing page and GitHub Pages stay
in sync.
