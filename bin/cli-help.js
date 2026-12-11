'use strict';

/** Gitropolis CLI help text and tiny terminal formatting helpers. */

const VERSION = '1.2.0';

const HELP_TEXT = `Gitropolis ${VERSION} 鈥?Your codebase is a city. Explore it.

Usage:
  gitropolis [repo] -o city.html [options]

Options:
  -o, --output <file>       HTML report path (default: city.html)
      --poster <file>       Also write a 1200x630 SVG skyline poster
      --json <file>         Also write the raw city JSON
      --theme day|night     Default renderer theme (default: day)
      --since <date>        Only consider commits since this date
      --exclude <glob>      Skip matching paths (repeatable, comma-separated)
      --max-buildings <n>   Cap the number of buildings (default: 1200)
      --districts <n>       Cap the number of districts (default: 24)
      --open                Open the generated HTML in your browser
  -h, --help                Show this help and exit
  -v, --version             Print the version and exit

Exit codes:
  0  success
  1  usage error
  2  analysis / write error

Examples:
  gitropolis . -o city.html --theme night
  gitropolis ./my-repo -o out/city.html --poster out/poster.svg
  gitropolis . -o city.html --exclude "dist/**,node_modules/**"
`;

const enabled = Boolean(process.env.FORCE_COLOR) ||
  (process.stdout && typeof process.stdout.isTTY === 'boolean' && process.stdout.isTTY);

function paint(code, text) {
  return enabled ? `\x1b[${code}m${text}\x1b[0m` : String(text);
}

const colors = {
  cyan: (text) => paint(36, text),
  green: (text) => paint(32, text),
  yellow: (text) => paint(33, text),
  red: (text) => paint(31, text),
  bold: (text) => paint(1, text),
  dim: (text) => paint(2, text),
};

function printHelp(stream = process.stdout) {
  stream.write(HELP_TEXT);
}

function printVersion(stream = process.stdout) {
  stream.write(`${VERSION}\n`);
}

module.exports = { VERSION, HELP_TEXT, colors, printHelp, printVersion };

