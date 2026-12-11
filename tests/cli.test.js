'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { main, parseArgs, UsageError, EXIT_USAGE } = require('../bin/gitropolis.js');
const { HELP_TEXT, VERSION } = require('../bin/cli-help.js');
const api = require('../index.js');

function io() {
  const sink = { out: '', err: '' };
  return {
    sink,
    stdout: { write: (text) => { sink.out += text; } },
    stderr: { write: (text) => { sink.err += text; } },
  };
}

function makeRepo() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gitropolis cli '));
  const git = (args) => execFileSync('git', args, {
    cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'],
  });
  git(['init', '-q', '-b', 'main']);
  git(['config', 'user.email', 'cli@example.com']);
  git(['config', 'user.name', 'CLI Tester']);
  fs.writeFileSync(path.join(dir, 'index.js'), 'module.exports = 1;\n');
  git(['add', '-A']);
  git(['commit', '-q', '-m', 'first']);
  return dir;
}

test('CLI --help and --version print expected text and exit 0', () => {
  const help = io();
  assert.equal(main(['--help'], help), 0);
  assert.ok(help.sink.out.includes('Usage:'));
  assert.ok(help.sink.out.includes('--poster'));
  assert.equal(help.sink.err, '');

  const version = io();
  assert.equal(main(['--version'], version), 0);
  assert.equal(version.sink.out, `${VERSION}\n`);
  assert.ok(HELP_TEXT.includes('Exit codes:'));
});

test('CLI reports usage errors with exit code 1', () => {
  const badFlag = io();
  assert.equal(main(['--bogus'], badFlag), EXIT_USAGE);
  assert.ok(badFlag.sink.err.includes('Unknown option'));

  const badTheme = io();
  assert.equal(main(['--theme', 'neon'], badTheme), EXIT_USAGE);
  assert.ok(badTheme.sink.err.includes('Invalid theme'));

  const missingValue = io();
  assert.equal(main(['-o'], missingValue), EXIT_USAGE);
  assert.ok(missingValue.sink.err.includes('Missing value'));

  assert.throws(() => parseArgs(['--max-buildings', '0']), UsageError);
});

test('CLI --exclude accepts repeated and comma-separated globs', () => {
  const parsed = parseArgs(['.', '--exclude', 'dist/**', '--exclude', 'node_modules/**,*.log']);
  assert.deepEqual(parsed.exclude, ['dist/**', 'node_modules/**', '*.log']);
  assert.throws(() => parseArgs(['--exclude', '']), UsageError);
});

test('CLI end-to-end writes HTML, poster and JSON', (t) => {
  const repo = makeRepo();
  const outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gitropolis out '));
  t.after(() => {
    fs.rmSync(repo, { recursive: true, force: true });
    fs.rmSync(outDir, { recursive: true, force: true });
  });
  const htmlPath = path.join(outDir, 'city.html');
  const posterPath = path.join(outDir, 'poster.svg');
  const jsonPath = path.join(outDir, 'city.json');

  const stream = io();
  const code = main([
    repo, '-o', htmlPath, '--poster', posterPath, '--json', jsonPath, '--theme', 'night',
  ], stream);

  assert.equal(code, 0, stream.sink.err);
  assert.ok(stream.sink.out.includes('Analyzed'));
  assert.ok(fs.existsSync(htmlPath));
  assert.ok(fs.existsSync(posterPath));
  assert.ok(fs.existsSync(jsonPath));
  assert.match(fs.readFileSync(htmlPath, 'utf8'), /^<!doctype html>/i);
  assert.match(fs.readFileSync(posterPath, 'utf8'), /^<svg/);
  assert.equal(JSON.parse(fs.readFileSync(jsonPath, 'utf8')).repo.name, path.basename(repo));
});

test('index.js exposes the documented public API', () => {
  ['analyze', 'layout', 'renderHtml', 'renderPoster', 'collectGitData', 'run'].forEach((name) => {
    assert.equal(typeof api[name], 'function', `${name} is exported`);
  });
});
