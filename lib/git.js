'use strict';

/**
 * Gitropolis — git data collection layer.
 *
 * Every git invocation uses child_process.execFileSync with an argument array.
 * User supplied paths are passed as `cwd` (or as plain, separate arguments) and
 * are never interpolated into a shell string, so paths with spaces, quotes or
 * shell metacharacters are safe.
 */

const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const COMMIT_MARKER = '__GITROPOLIS_COMMIT__';
const FIELD_SEPARATOR = '\x1f';
const MAX_GIT_BUFFER = 128 * 1024 * 1024;
const DEFAULT_MAX_FILES = 5000;
const DEFAULT_TIMELINE_CAP = 500;
const MAX_LOC_SAMPLE_BYTES = 25000;

class GitError extends Error {
  constructor(message, options = {}) {
    super(message);
    this.name = 'GitError';
    if (options.command) this.command = options.command;
    if (options.exitCode !== undefined) this.exitCode = options.exitCode;
    if (options.error) this.originalError = options.error;
  }
}

// ---------------------------------------------------------------------------
// Language mapping (shared with the layout layer through the public exports).
// ---------------------------------------------------------------------------

const LANGUAGE_COLORS = {
  JavaScript: '#f1e05a', TypeScript: '#3178c6', JSX: '#61dafb', JSON: '#a3b1c6',
  Markdown: '#8b93ff', HTML: '#e34c26', CSS: '#563d7c', SCSS: '#c6538c',
  Python: '#3572A5', Go: '#00ADD8', Rust: '#dea584', Java: '#b07219',
  Kotlin: '#A97BFF', C: '#555555', 'C++': '#f34b7d', 'C#': '#178600',
  Ruby: '#701516', PHP: '#4F5D95', Swift: '#F05138', Scala: '#c22d40',
  Shell: '#89e051', YAML: '#cb171e', TOML: '#9d420b', XML: '#0060ac',
  SQL: '#e38c00', Vue: '#41b883', Svelte: '#ff3e00', Lua: '#000080',
  Dart: '#00B4AB', R: '#198CE7', Perl: '#0298c3', Elixir: '#6e4a7e',
  Haskell: '#5e5086', Clojure: '#db5855', Groovy: '#4298b8',
  'Protocol Buffers': '#e100b8', GraphQL: '#e10098', Dockerfile: '#384d54',
  Makefile: '#427819', CMake: '#da3434', INI: '#92b5eb', 'Git Ignore': '#94a3b8',
  Other: '#94a3b8',
};

const EXTENSION_LANGUAGE = {
  js: 'JavaScript', mjs: 'JavaScript', cjs: 'JavaScript',
  jsx: 'JSX', ts: 'TypeScript', mts: 'TypeScript', cts: 'TypeScript', tsx: 'TypeScript',
  json: 'JSON', jsonc: 'JSON', md: 'Markdown', markdown: 'Markdown',
  html: 'HTML', htm: 'HTML', xhtml: 'HTML', css: 'CSS', scss: 'SCSS',
  sass: 'SCSS', less: 'CSS', py: 'Python', pyw: 'Python', ipynb: 'JSON',
  go: 'Go', rs: 'Rust', java: 'Java', kt: 'Kotlin', kts: 'Kotlin',
  c: 'C', h: 'C', cpp: 'C++', cc: 'C++', cxx: 'C++', hpp: 'C++', hh: 'C++', hxx: 'C++',
  cs: 'C#', rb: 'Ruby', php: 'PHP', swift: 'Swift', scala: 'Scala',
  sh: 'Shell', bash: 'Shell', zsh: 'Shell', fish: 'Shell', ps1: 'Shell',
  bat: 'Shell', cmd: 'Shell', yml: 'YAML', yaml: 'YAML',
  toml: 'TOML', ini: 'INI', cfg: 'INI', conf: 'INI', xml: 'XML', svg: 'XML',
  sql: 'SQL', vue: 'Vue', svelte: 'Svelte', lua: 'Lua', dart: 'Dart',
  r: 'R', pl: 'Perl', ex: 'Elixir', exs: 'Elixir', erl: 'Erlang',
  hs: 'Haskell', clj: 'Clojure', groovy: 'Groovy', gradle: 'Groovy',
  proto: 'Protocol Buffers', graphql: 'GraphQL', gql: 'GraphQL',
  txt: 'Other', lock: 'Other', map: 'Other', pdf: 'Other', png: 'Other',
  jpg: 'Other', jpeg: 'Other', gif: 'Other', webp: 'Other', ico: 'Other',
  woff: 'Other', woff2: 'Other', ttf: 'Other', otf: 'Other',
  mp4: 'Other', zip: 'Other', gz: 'Other',
};

const SPECIAL_FILENAMES = {
  dockerfile: 'Dockerfile', makefile: 'Makefile', 'cmakelists.txt': 'CMake',
  '.gitignore': 'Git Ignore', '.gitattributes': 'Git Ignore',
  '.eslintrc': 'JSON', '.prettierrc': 'JSON', '.babelrc': 'JSON',
};

function normalizePath(value) {
  return String(value || '').replace(/\\/g, '/').replace(/^\.\//, '');
}

/**
 * Compile user-supplied --exclude globs into path matchers.
 * Supports * (within a segment), ** (across segments), ? (single character)
 * and plain directory names (which exclude the whole subtree).
 */
function compileExclude(patterns) {
  const list = (Array.isArray(patterns) ? patterns : String(patterns || '').split(','))
    .map((item) => normalizePath(String(item).trim()))
    .filter(Boolean);
  return list.map((pattern) => {
    const source = pattern
      .replace(/[.+^${}()|[\]\\]/g, '\\$&')
      .replace(/\*\*/g, '\u0000')
      .replace(/\*/g, '[^/]*')
      .replace(/\u0000/g, '.*')
      .replace(/\?/g, '[^/]');
    const plain = !/[*?]/.test(pattern) && !pattern.endsWith('/');
    return {
      exact: new RegExp(`^${source}$`),
      prefix: plain ? `${pattern.replace(/\/$/, '')}/` : null,
    };
  });
}

function isExcluded(filePath, matchers) {
  if (!Array.isArray(matchers) || matchers.length === 0) return false;
  const normalized = normalizePath(filePath);
  return matchers.some((matcher) =>
    matcher.exact.test(normalized) || (matcher.prefix && normalized.startsWith(matcher.prefix)));
}

function languageFor(filePath) {
  const normalized = normalizePath(filePath);
  const base = path.posix.basename(normalized).toLowerCase();
  if (SPECIAL_FILENAMES[base]) return SPECIAL_FILENAMES[base];
  if (base.startsWith('dockerfile.')) return 'Dockerfile';
  const dot = base.lastIndexOf('.');
  const extension = dot > 0 ? base.slice(dot + 1) : '';
  return EXTENSION_LANGUAGE[extension] || 'Other';
}

function colorFor(language) {
  return LANGUAGE_COLORS[language] || LANGUAGE_COLORS.Other;
}

function countLines(buffer) {
  if (!buffer || buffer.length === 0) return 0;
  const sample = buffer.length > MAX_LOC_SAMPLE_BYTES
    ? buffer.subarray(0, MAX_LOC_SAMPLE_BYTES)
    : buffer;
  for (let i = 0; i < sample.length; i += 1) {
    if (sample[i] === 0) return 0; // binary content
  }
  const text = sample.toString('utf8');
  const parts = text.split(/\r\n|\n|\r/);
  if (parts.length && parts[parts.length - 1] === '') parts.pop();
  return parts.length;
}

// ---------------------------------------------------------------------------
// Git plumbing
// ---------------------------------------------------------------------------

function describeStderr(stderr) {
  if (!stderr) return '';
  const text = Buffer.isBuffer(stderr) ? stderr.toString('utf8') : String(stderr);
  return text.replace(/\s+/g, ' ').trim();
}

function runGit(cwd, args) {
  if (!Array.isArray(args) || args.length === 0) {
    throw new GitError('Internal error: no git arguments were supplied.', { command: 'git' });
  }
  const command = `git ${args.join(' ')}`;
  try {
    return execFileSync('git', args, {
      cwd,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      maxBuffer: MAX_GIT_BUFFER,
      windowsHide: true,
    });
  } catch (error) {
    if (error.code === 'ENOENT') {
      throw new GitError(
        'Could not find the git executable. Install Git and ensure it is on PATH.',
        { command, error }
      );
    }
    const detail = describeStderr(error.stderr) || describeStderr(error.stdout);
    throw new GitError(
      detail ? `Git command failed (${command}): ${detail}` : `Git command failed (${command}): ${error.message || 'unknown error'}`,
      { command, exitCode: error.status, error }
    );
  }
}

/** Run a git command that is allowed to fail (empty repo, missing ref, ...). */
function tryGit(cwd, args, fallback = '') {
  try {
    return runGit(cwd, args);
  } catch (_error) {
    return fallback;
  }
}

function toInteger(value) {
  const parsed = Number.parseInt(String(value == null ? '' : value).trim(), 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

/** Decode git's C-style quoting for unusual paths (tabs, newlines, non-ASCII). */
function unquotePath(value) {
  if (value.length < 2 || value[0] !== '"' || value[value.length - 1] !== '"') return value;
  const escapes = {
    n: '\n', r: '\r', t: '\t', b: '\b', f: '\f', v: '\v', a: '\x07',
    '\\': '\\', '"': '"',
  };
  let output = '';
  for (let i = 1; i < value.length - 1; i += 1) {
    const char = value[i];
    if (char !== '\\') { output += char; continue; }
    const next = value[i + 1];
    if (next === undefined) break;
    i += 1;
    if (Object.prototype.hasOwnProperty.call(escapes, next)) {
      output += escapes[next];
    } else if (/[0-7]/.test(next)) {
      let octal = next;
      while (octal.length < 3 && /[0-7]/.test(value[i + 1] || '')) {
        octal += value[i + 1];
        i += 1;
      }
      output += String.fromCharCode(Number.parseInt(octal, 8));
    } else {
      output += next;
    }
  }
  return output;
}

/**
 * Parse `git log --numstat --pretty=format:<marker>...` output.
 * Binary changes (`-` counts) are retained as zero-line changes.
 */
function parseNumstatLog(text) {
  const commits = [];
  let current = null;
  for (const rawLine of String(text || '').split(/\r?\n/)) {
    if (rawLine.startsWith(COMMIT_MARKER)) {
      const fields = rawLine.slice(COMMIT_MARKER.length).split(FIELD_SEPARATOR);
      current = {
        hash: fields[0] || '',
        author: fields[1] || 'Unknown',
        email: fields[2] || '',
        date: fields[3] || '',
        message: fields.slice(4).join(FIELD_SEPARATOR),
        files: [],
      };
      commits.push(current);
      continue;
    }
    if (!current || !rawLine.trim()) continue;
    const columns = rawLine.split('\t');
    if (columns.length < 3) continue;
    const binary = columns[0].trim() === '-' || columns[1].trim() === '-';
    current.files.push({
      path: normalizePath(unquotePath(columns.slice(2).join('\t'))),
      added: binary ? 0 : toInteger(columns[0]),
      deleted: binary ? 0 : toInteger(columns[1]),
      binary,
    });
  }
  return commits;
}

/** Parse `git log --format=<marker>...` into lightweight commit records. */
function parseCommitFormat(text) {
  const commits = [];
  for (const rawLine of String(text || '').split(/\r?\n/)) {
    if (!rawLine.startsWith(COMMIT_MARKER)) continue;
    const fields = rawLine.slice(COMMIT_MARKER.length).split(FIELD_SEPARATOR);
    commits.push({
      hash: fields[0] || '',
      author: fields[1] || 'Unknown',
      email: fields[2] || '',
      date: fields[3] || '',
      message: fields.slice(4).join(FIELD_SEPARATOR),
    });
  }
  return commits;
}

/** Parse `git shortlog -sne HEAD` output. */
function parseShortlog(text) {
  const entries = [];
  for (const line of String(text || '').split(/\r?\n/)) {
    if (!line.trim()) continue;
    const match = line.match(/^\s*(\d+)\s+(.+?)\s+<([^>]*)>\s*$/);
    if (match) {
      entries.push({ count: toInteger(match[1]), name: match[2].trim(), email: match[3].trim() });
      continue;
    }
    const countOnly = line.match(/^\s*(\d+)\s+(.+?)\s*$/);
    if (countOnly) {
      entries.push({ count: toInteger(countOnly[1]), name: countOnly[2].trim(), email: '' });
    }
  }
  return entries;
}

/** Split NUL-delimited `git ls-files -z` output. */
function parseFileList(text) {
  return String(text || '')
    .split('\0')
    .map((item) => normalizePath(item.trim()))
    .filter(Boolean);
}

function sampleEvenly(items, cap) {
  const list = Array.isArray(items) ? items : [];
  if (cap > 0 && list.length > cap) {
    if (cap === 1) return [list[0]];
    const result = [];
    for (let i = 0; i < cap; i += 1) {
      result.push(list[Math.floor(i * (list.length - 1) / (cap - 1))]);
    }
    return result;
  }
  return list.slice();
}

/**
 * Collect all raw repository data.
 *
 * Returns a plain, JSON-serialisable object containing a SPEC-shaped `repo`
 * summary, per-file records and commit records (timeline capped at 500), plus
 * the internal fields the layout layer needs. Empty repositories are valid.
 * Non-repositories and missing paths throw GitError.
 */
function collectGitData(repo = '.', opts = {}) {
  const options = opts || {};
  const repoPath = path.resolve(repo || '.');
  if (!fs.existsSync(repoPath)) {
    throw new GitError(`Repository path does not exist: ${repoPath}`);
  }
  if (!fs.statSync(repoPath).isDirectory()) {
    throw new GitError(`Repository path is not a directory: ${repoPath}`);
  }

  const insideWorkTree = tryGit(repoPath, ['rev-parse', '--is-inside-work-tree']).trim();
  if (insideWorkTree !== 'true') {
    throw new GitError(`Not a git repository: ${repoPath}`);
  }

  const hasHead = Boolean(tryGit(repoPath, ['rev-parse', '--verify', 'HEAD']).trim());
  const isShallow = tryGit(repoPath, ['rev-parse', '--is-shallow-repository']).trim() === 'true';
  let branch = tryGit(repoPath, ['symbolic-ref', '--short', 'HEAD']).trim();
  if (!branch) branch = tryGit(repoPath, ['rev-parse', '--abbrev-ref', 'HEAD']).trim() || 'HEAD';

  const since = options.since || null;
  const sinceArgs = since ? [`--since=${since}`] : [];
  const markerFormat = `--pretty=format:${COMMIT_MARKER}%H${FIELD_SEPARATOR}%an${FIELD_SEPARATOR}%ae${FIELD_SEPARATOR}%aI${FIELD_SEPARATOR}%s`;

  const numstatArgs = ['log', '--no-renames', '--numstat'].concat(sinceArgs, [markerFormat]);
  const dateArgs = ['log'].concat(sinceArgs, ['--format=%aI']);

  const rawLog = hasHead ? tryGit(repoPath, numstatArgs) : '';
  const rawFiles = tryGit(repoPath, ['ls-files', '-z']);
  const rawShortlog = hasHead ? tryGit(repoPath, ['shortlog', '-sne', 'HEAD']) : '';
  const rawCount = hasHead ? tryGit(repoPath, ['rev-list', '--count', 'HEAD'].concat(sinceArgs), '0') : '0';
  const rawDates = hasHead ? tryGit(repoPath, dateArgs) : '';

  // git log returns newest first; keep both orders for downstream consumers.
  const logCommitsNewestFirst = parseNumstatLog(rawLog);
  const chronological = logCommitsNewestFirst.slice().reverse();
  const commits = sampleEvenly(chronological, DEFAULT_TIMELINE_CAP);

  const allDates = String(rawDates || '')
    .split(/\r?\n/)
    .map((date) => date.trim())
    .filter(Boolean);

  const maxFiles = Math.max(1, toInteger(options.maxFiles) || DEFAULT_MAX_FILES);
  const excludeMatchers = compileExclude(options.exclude);
  const allTracked = parseFileList(rawFiles).filter((file) => !isExcluded(file, excludeMatchers));
  const selected = allTracked.slice(0, maxFiles);
  const selectedSet = new Set(selected);

  // Aggregate per-file statistics from the (possibly sampled) commit log.
  const fileMap = new Map();
  function ensureFile(filePath) {
    let entry = fileMap.get(filePath);
    if (!entry) {
      entry = {
        path: filePath,
        name: path.posix.basename(filePath),
        language: languageFor(filePath),
        color: colorFor(languageFor(filePath)),
        loc: 0,
        additions: 0,
        deletions: 0,
        commits: 0,
        contributors: [],
        firstCommit: null,
        lastCommit: null,
      };
      entry._contributors = new Set();
      fileMap.set(filePath, entry);
    }
    return entry;
  }

  for (const relative of selected) ensureFile(relative);

  for (const commit of chronological) {
    const short = {
      hash: commit.hash,
      date: commit.date,
      message: commit.message,
      author: commit.author,
    };
    for (const changed of commit.files || []) {
      const filePath = changed.path;
      if (!filePath || isExcluded(filePath, excludeMatchers)) continue;
      const entry = ensureFile(filePath);
      entry.additions += changed.added || 0;
      entry.deletions += changed.deleted || 0;
      entry.commits += 1;
      if (commit.author) entry._contributors.add(commit.author);
      if (!entry.firstCommit) entry.firstCommit = short;
      entry.lastCommit = short;
    }
  }

  // Read LOC from the working tree (bounded work; binary/unreadable -> 0).
  for (const relative of selected) {
    const entry = fileMap.get(relative);
    try {
      const buffer = fs.readFileSync(path.join(repoPath, relative));
      entry.loc = countLines(buffer);
    } catch (_error) {
      entry.loc = 0;
    }
  }

  const files = Array.from(fileMap.values())
    .map((entry) => {
      const contributors = Array.from(entry._contributors).sort();
      delete entry._contributors;
      entry.contributors = contributors;
      return entry;
    })
    .sort((a, b) => b.loc - a.loc || a.path.localeCompare(b.path));

  const shortlog = parseShortlog(rawShortlog);
  const contributorCount = shortlog.length
    ? shortlog.length
    : new Set(chronological.map((commit) => commit.author).filter(Boolean)).size;

  const languageBytes = new Map();
  for (const file of files) {
    if (!selectedSet.has(file.path) || file.loc <= 0) continue;
    languageBytes.set(file.language, (languageBytes.get(file.language) || 0) + file.loc);
  }
  const totalBytes = Array.from(languageBytes.values()).reduce((sum, value) => sum + value, 0);
  const languages = Array.from(languageBytes.entries())
    .map(([name, bytes]) => ({
      name,
      bytes,
      color: colorFor(name),
      percent: totalBytes > 0 ? Math.round((bytes / totalBytes) * 1000) / 10 : 0,
    }))
    .sort((a, b) => b.bytes - a.bytes || a.name.localeCompare(b.name));

  const commitCount = toInteger(rawCount.trim()) || chronological.length;
  const sinceDate = allDates.length ? allDates[0] : (commits.length ? commits[0].date : null);
  const repoName = path.basename(repoPath) || repoPath;

  return {
    version: 1,
    generatedAt: new Date().toISOString(),
    repo: {
      name: repoName,
      path: repoPath,
      branch,
      commits: commitCount,
      files: allTracked.length,
      contributors: contributorCount,
      languages,
      since: sinceDate || null,
    },
    files,
    commits,
    // Internal fields consumed by analyze()/layout().
    repoPath,
    repoName,
    trackedFiles: allTracked,
    shortlog,
    commitCount,
    allDates,
    isShallow,
    truncated: allTracked.length > selected.length,
    totalTrackedFiles: allTracked.length,
    options: { since, maxFiles, exclude: (Array.isArray(options.exclude) ? options.exclude : []).slice() },
  };
}

module.exports = {
  runGit,
  tryGit,
  collectGitData,
  parseNumstatLog,
  parseCommitFormat,
  parseShortlog,
  parseFileList,
  unquotePath,
  normalizePath,
  compileExclude,
  isExcluded,
  sampleEvenly,
  languageFor,
  colorFor,
  countLines,
  LANGUAGE_COLORS,
  EXTENSION_LANGUAGE,
  DEFAULT_MAX_FILES,
  DEFAULT_TIMELINE_CAP,
  GitError,
};
