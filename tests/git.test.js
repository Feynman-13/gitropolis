'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const {
  collectGitData,
  GitError,
  parseNumstatLog,
  parseShortlog,
  unquotePath,
  sampleEvenly,
  compileExclude,
  isExcluded,
} = require('../lib/git.js');

function git(dir, args, env) {
  return execFileSync('git', args, {
    cwd: dir,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
    env: env || process.env,
  });
}

function makeFixture(withCommits = true) {
  // Deliberately include a space in the path to exercise injection-free handling.
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gitropolis test '));
  git(dir, ['init', '-q', '-b', 'main']);
  git(dir, ['config', 'user.email', 'ada@example.com']);
  git(dir, ['config', 'user.name', 'Ada Lovelace']);
  if (withCommits) {
    fs.mkdirSync(path.join(dir, 'src'));
    fs.mkdirSync(path.join(dir, 'docs'));
    fs.writeFileSync(path.join(dir, 'src', 'app.js'), 'const a = 1;\n'.repeat(12));
    fs.writeFileSync(path.join(dir, 'docs', 'guide.md'), '# Guide\n');
    fs.writeFileSync(path.join(dir, 'README.md'), '# Hello\n');
    git(dir, ['add', '-A']);
    const env = {
      ...process.env,
      GIT_AUTHOR_DATE: '2024-01-01T00:00:00Z',
      GIT_COMMITTER_DATE: '2024-01-01T00:00:00Z',
    };
    git(dir, ['commit', '-q', '-m', 'initial commit'], env);
    fs.writeFileSync(path.join(dir, 'src', 'my file.js'), 'const b = 2;\n'.repeat(7));
    fs.writeFileSync(path.join(dir, 'README.md'), '# Hello\n\nUpdated.\n');
    git(dir, ['add', '-A']);
    const env2 = {
      ...process.env,
      GIT_AUTHOR_DATE: '2024-02-02T00:00:00Z',
      GIT_COMMITTER_DATE: '2024-02-02T00:00:00Z',
    };
    git(dir, ['commit', '-q', '-m', 'add spaced file'], env2);
  }
  return dir;
}

test('collectGitData reads a real repository with paths containing spaces', (t) => {
  const dir = makeFixture();
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));

  const data = collectGitData(dir);
  assert.equal(data.repo.name, path.basename(dir));
  assert.equal(data.repo.branch, 'main');
  assert.equal(data.isShallow, false);
  assert.equal(data.truncated, false);
  assert.ok(data.commitCount >= 2, 'at least two commits are collected');
  assert.equal(data.commits.length, data.commitCount);
  assert.ok(data.files.some((file) => file.path === 'src/app.js' && file.loc > 0));
  assert.ok(data.files.some((file) => file.path === 'src/my file.js'),
    'filename with a space survives parsing');
  assert.ok(data.files.every((file) => !file.path.includes('"')), 'paths are unquoted');
  assert.ok(data.repo.languages.some((lang) => lang.name === 'JavaScript'));
  assert.ok(data.commits.every((commit) => typeof commit.hash === 'string' && commit.hash.length > 0));
});

test('--exclude globs skip files and whole subtrees', (t) => {
  const dir = makeFixture();
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));

  const patterns = ['docs/**', '*.md'];
  const matchers = compileExclude(patterns);
  assert.ok(isExcluded('docs/guide.md', matchers));
  assert.ok(isExcluded('README.md', matchers));
  assert.ok(!isExcluded('src/app.js', matchers));

  const data = collectGitData(dir, { exclude: patterns });
  assert.ok(!data.files.some((file) => file.path.startsWith('docs/')), 'docs subtree excluded');
  assert.ok(!data.files.some((file) => file.path.endsWith('.md')), 'markdown excluded');
  assert.ok(data.files.some((file) => file.path === 'src/app.js'));
  assert.equal(data.repo.files, data.files.length);
});

test('collectGitData handles an empty repository without throwing', (t) => {
  const dir = makeFixture(false);
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));

  const data = collectGitData(dir);
  assert.equal(data.commitCount, 0);
  assert.deepEqual(data.commits, []);
  assert.deepEqual(data.files, []);
  assert.equal(data.repo.files, 0);
});

test('collectGitData rejects a non-git directory with GitError', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gitropolis nongit '));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  assert.throws(() => collectGitData(dir), GitError);
  assert.throws(() => collectGitData(path.join(dir, 'missing')), GitError);
});

test('--since filters commits by date', (t) => {
  const dir = makeFixture();
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const all = collectGitData(dir);
  const filtered = collectGitData(dir, { since: '2024-01-15' });
  assert.ok(all.commitCount > filtered.commitCount);
  assert.ok(filtered.commits.every((c) => new Date(c.date) >= new Date('2024-01-15')));
});

test('log parsers handle numstat, binary files, shortlog and quoted paths', () => {
  const numstat = '__GITROPOLIS_COMMIT__' +
    'abc123\x1fAda\x1fada@example.com\x1f2024-01-01T00:00:00Z\x1ffirst commit' +
    '\n12\t3\tsrc/a.js\n-\t-\timage.png';
  const stats = parseNumstatLog(numstat);
  assert.equal(stats.length, 1);
  assert.equal(stats[0].hash, 'abc123');
  assert.equal(stats[0].message, 'first commit');
  assert.equal(stats[0].files[0].added, 12);
  assert.equal(stats[0].files[0].deleted, 3);
  assert.equal(stats[0].files[1].path, 'image.png');
  assert.equal(stats[0].files[1].binary, true);

  const shortlog = '    3\tAda Lovelace <ada@example.com>\n    1\tGrace Hopper <grace@example.com>\n';
  const contributors = parseShortlog(shortlog);
  assert.equal(contributors.length, 2);
  assert.equal(contributors[0].name, 'Ada Lovelace');
  assert.equal(contributors[0].count, 3);

  assert.equal(unquotePath('"src/my file.js"'), 'src/my file.js');
  assert.equal(unquotePath('plain.txt'), 'plain.txt');
  assert.deepEqual(sampleEvenly([1, 2, 3, 4, 5], 3), [1, 3, 5]);
  assert.deepEqual(sampleEvenly([1, 2, 3], 1), [1]);
  assert.deepEqual(sampleEvenly([], 10), []);
});
