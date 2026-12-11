# Security Policy

## Supported versions

Gitropolis is a small, single-maintainer project. Only the latest released
version receives security fixes.

| Version | Supported |
| ------- | --------- |
| 1.0.x   | Yes       |
| < 1.0   | No        |

## Reporting a vulnerability

Please **do not** open a public issue for a security problem. Instead, use
GitHub's private vulnerability reporting: open the **Security** tab of the
[Feynman-13/gitropolis][repo] repository and choose **Report a vulnerability**.
This creates a private advisory visible only to the maintainers and you.

Include, if you can:

- A description of the issue and its impact
- Steps to reproduce, ideally with a minimal repository or input
- The Gitropolis version and Node.js version you used
- Any suggested fix

## What to expect

- We aim to acknowledge a report within a few days, though this is a
  best-effort promise and not a guarantee.
- We will keep the report private while we investigate and prepare a fix.
- We will credit reporters in the release notes if they wish to be named.

## Scope

In scope: the CLI and its argument handling, the analysis and layout code, the
HTML/SVG escaping in generated reports, and the local browser page.

Out of scope: vulnerabilities in a repository being visualized, in Node.js
itself, or in GitHub's API. Please report those to their respective owners.

A note on generated reports: Gitropolis inlines repository data into an HTML
file. Escaping that data correctly is a security priority for this project, so
reports of escaping or injection problems are especially welcome.

[repo]: https://github.com/Feynman-13/gitropolis
