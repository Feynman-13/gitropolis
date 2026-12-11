# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

Nothing in this section is released yet.

## [1.2.0] - 2026-12-12

### Added

- `--exclude <glob>` CLI flag and Action input for skipping vendored/generated
  paths, with `*`, `**`, `?`, comma-separated and repeatable patterns.
- **Record** button in generated cities that captures an 8-second WebM tour via
  `MediaRecorder` and downloads it, where the browser supports it.

## [1.1.0] - 2026-12-12

### Added

- `--exclude <glob>` CLI flag and Action input for skipping vendored/generated
  paths, with `*`, `**`, `?`, comma-separated and repeatable patterns.

## [1.0.0] - 2026-12-12

> Placeholder entry for the first stable release. The exact date and contents
> will be finalized when the release is tagged; until then, treat this section
> as a description of the intended 1.0.0 feature set, not a published release.

### Added

- Zero-dependency Node.js 18+ CLI that turns a local Git repository into a
  single self-contained, offline HTML city.
- Isometric city rendering: files as buildings (height by lines of code, color
  by language), directories as districts, roads with commit-driven traffic,
  parks for docs/asset directories, and landmarks for top contributors.
- Time-machine growth slider driven by sampled commit history, plus an
  auto-tour, search, day/night themes, and fit-to-city controls.
- `--poster` option to emit a static SVG poster and `--json` option to emit the
  raw city data.
- Programmatic API exposing `analyze`, `layout`, `renderHtml`, `renderPoster`,
  `collectGitData`, and `run`.
- A self-contained browser page for public GitHub repositories, based solely
  on the GitHub REST API with no backend.
- A GitHub Action for generating a city in CI.
- Documentation, a landing page, a pre-generated demo, and examples.

[Unreleased]: https://github.com/Feynman-13/gitropolis/compare/v1.2.0...HEAD
[1.2.0]: https://github.com/Feynman-13/gitropolis/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/Feynman-13/gitropolis/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/Feynman-13/gitropolis/releases/tag/v1.0.0

