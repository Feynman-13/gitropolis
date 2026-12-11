# Launch and sharing playbook

This document is for maintainers and early supporters. It explains how to
share Gitropolis honestly and includes ready-to-use post drafts. The short
version: **build something useful, show it to the right people, and keep
improving it.** Stars follow distribution and maintenance, not manipulation.

## Positioning

- **One-line pitch:** Your codebase is a city. Explore it.
- **What it is:** a zero-dependency Node 18+ CLI that turns a Git repository
  into a single self-contained, offline HTML city. There is also a browser page
  for public GitHub repositories and a GitHub Action.
- **Who it is for:** developers who enjoy visualizations, people exploring a
  new codebase, and anyone who wants a shareable snapshot of a repository's
  structure and history.
- **What makes it different:** no dependencies, no backend, no CDN, and one
  portable HTML file you can open offline or hand to someone else.

Lead with what the tool does and show a real city. Avoid superlatives you
cannot back up ("the best", "revolutionary", "used by thousands"). We do not
have star counts or user numbers to claim, and we do not invent them.

## Before you share

1. `node --test tests/` passes.
2. The generated `demo/city.html` opens offline with no console errors.
3. The landing page and online page are published and their links resolve.
4. The README's commands have been run once as written.
5. Known limitations are stated plainly (see the honesty note below).

## Honesty note — keep this in every launch post

- CLI lines of code are counted from the **working tree**, not reconstructed
  for every historical commit.
- The browser page estimates LOC from GitHub API blob **sizes**, not from a
  local clone; it has no per-line history or hotspot data.
- We do not claim stars, users, or press we do not have.

## Where to share

- **Hacker News — Show HN:** best for a technical audience that values the
  zero-dependency, offline, self-contained angle.
- **Reddit r/programming:** lead with a concrete description and a link to a
  live demo.
- **X / Mastodon / Bluesky:** a short post or a small thread with a screenshot
  or short clip of the city being explored.
- **Relevant communities:** language- or tooling-specific forums where the
  topic is on-topic. Read the rules first and do not crosspost the same text
  everywhere.
- **Your own repositories:** use the tool on a project you maintain and share
  the resulting city with that project's community, if appropriate.

Share once per venue. Do not spam multiple threads or subreddits with the same
message.

## Draft: Show HN

**Title:**

```
Show HN: Gitropolis – turn a Git repo into an explorable isometric city
```

**Body:**

```
Hi HN,

I built Gitropolis, a zero-dependency Node 18+ CLI that turns a Git repository
into a single self-contained HTML file: an isometric city you can pan, zoom,
and explore offline.

Files are buildings (height by lines of code, color by language), directories
are districts, commits drive traffic and a time-machine growth slider, and
top contributors become landmarks. There is also a browser page for public
GitHub repos and a GitHub Action.

Try it:

  npx gitropolis . -o city.html --poster city.svg --open

Links:
- Landing page: https://feynman-13.github.io/gitropolis/
- Live demo: https://feynman-13.github.io/gitropolis/demo/city.html
- Online (public GitHub repos): https://feynman-13.github.io/gitropolis/online.html
- Source: https://github.com/Feynman-13/gitropolis

A few honest notes: LOC comes from the working tree, and the browser page
estimates LOC from GitHub API blob sizes rather than a local clone. The goal
was a portable, dependency-free artifact, not a precise historical model.

It is early and I would love feedback on the visualization, the CLI, or the
rendering approach. Happy to answer questions.
```

## Draft: Reddit r/programming

**Title:**

```
Gitropolis: a zero-dependency CLI that renders your Git repo as an offline isometric city
```

**Body:**

```
I made a small tool called Gitropolis. Point it at a local Git repo and it
writes one self-contained HTML file containing an explorable isometric city.

- Files are buildings; height tracks lines of code and color tracks language.
- Directories become districts; top-level folders with only docs/assets turn
  into parks.
- Commit history drives road traffic and a time slider that grows the city
  commit by commit.
- The most prolific contributors become landmarks.
- Drag to pan, scroll to zoom, hover for tooltips, click for file details.

Everything is vanilla JS/CSS/HTML. No dependencies, no CDN, no backend — the
output opens offline. There's also a browser page for public GitHub repos that
uses only the GitHub REST API.

  npx gitropolis . -o city.html --poster city.svg --open

Live demo: https://feynman-13.github.io/gitropolis/demo/city.html
Source: https://github.com/Feynman-13/gitropolis

Caveats: LOC is from the working tree (CLI) or estimated from API blob size
(browser), and the browser view has no per-line history. I'd welcome feedback
or ideas for what to visualize next.
```

## Draft: X / short social post

```
Your codebase is a city. 🏙️

Gitropolis turns a Git repo into a self-contained, offline HTML city — files
are buildings, commits drive traffic and growth, top contributors become
landmarks. Zero dependencies.

npx gitropolis . -o city.html --open

Demo: https://feynman-13.github.io/gitropolis/demo/city.html
Repo: https://github.com/Feynman-13/gitropolis
```

Optional follow-up posts in the same thread: a screenshot of the demo, a short
clip of the time slider, and one honest limitation ("LOC is from the working
tree, not full history").

## What not to do

These are forbidden and will not be tolerated:

- **Buying stars, followers, or engagement.** No paid services, no
  star-for-star schemes, no incentivized stars.
- **Fake engagement.** No alt accounts, no asking friends to pretend to be
  independent users, no fabricated testimonials or screenshots.
- **Spam.** No mass DMs, no posting the same message across many threads or
  subreddits, no replies that derail unrelated conversations.
- **Star-begging.** Do not gate help, features, or attention behind starring.
  Do not put "star to continue" or guilt-tripping language in issues, docs, or
  posts. A single unobtrusive link to the repository is enough.
- **Inflated claims.** Do not invent user counts, star counts, press mentions,
  or endorsements.

## Why this works better

Distribution puts the tool in front of people who might actually use it.
Maintenance — fixing bugs, answering questions, improving docs — turns that
attention into trust. Stars are a side effect of those two things. Manipulation
may move a number briefly, but it damages credibility and the community, and
it is not how this project will grow.

## After you share

- Stay available to answer questions on the day of launch.
- Write down recurring questions and fold the answers into the FAQ.
- Turn good bug reports into fixes and tests.
- Thank people for feedback without asking for stars in return.
- Keep changes small and steady; a maintained, boring project beats a loud
  launch with no follow-through.
