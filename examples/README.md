# Examples

This directory collects walkthroughs for pointing Gitropolis at real,
well-known repositories. The goal is to show what the tool produces on code
bases of different sizes and shapes.

Gitropolis analyzes a **local** Git repository. To visualize a public project,
clone it first, then run Gitropolis on the clone.

## Basic pattern

```bash
# Clone the repository you want to visualize
git clone https://github.com/<owner>/<repo>.git
cd <repo>

# Build a city from the local checkout
npx gitropolis . -o city.html --poster city.svg --open
```

Then open `city.html` in any browser. It works offline, so you can move the
file anywhere or share it as-is.

## Trying it on popular repositories

The commands below are suggestions — they clone public repositories you can
inspect yourself. Pin or update the branches as you like.

**A large application (React):**

```bash
git clone https://github.com/facebook/react.git
npx gitropolis react -o react-city.html --poster react-city.svg --max-buildings 1200
```

**A runtime and its tooling (Node.js):**

```bash
git clone https://github.com/nodejs/node.git
npx gitropolis node -o node-city.html --theme night --districts 12
```

**A framework with clear directory structure (Vue):**

```bash
git clone https://github.com/vuejs/core.git
npx gitropolis core -o vue-city.html --poster vue-city.svg
```

**A repository you maintain yourself:**

```bash
npx gitropolis . -o my-city.html --since 2025-01-01 --open
```

`--since` narrows the commit history used for the time machine, which is handy
for very old repositories where you only care about recent growth.

## Full history vs. shallow clones

The time-machine slider is built from a repository's commit history. A shallow
clone (`git clone --depth 1`) is faster but contains almost no history, so the
time machine will have little to animate. For a richer city, use a full clone.
For very large repositories, `--since` is often a good middle ground.

## What to look for in the output

- **Building height** reflects lines of code in the working tree — tall towers
  are the largest files by LOC.
- **Building color** reflects the detected language.
- **Districts** are top-level directories; densely committed districts get
  busier roads.
- **Landmarks** mark the most prolific contributors.
- Drag to pan, scroll to zoom, hover for a tooltip, and click a building for
  file details and its last commit.

## Accuracy note

Lines of code in CLI-generated cities are counted from the **working tree**,
not reconstructed from every historical commit. This is fast and predictable,
but it means the city shows the code as it exists now, with historical commit
activity overlaid for growth and traffic. See the README FAQ for details.
