'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { analyze, layout } = require('../lib/layout.js');

function commits(count = 3) {
  return Array.from({ length: count }, (_, index) => ({
    hash: `h${index}`,
    date: new Date(Date.UTC(2024, 0, 1 + index)).toISOString(),
    author: index % 2 === 0 ? 'Ada' : 'Grace',
    message: `commit ${index}`,
    filesChanged: 1,
  }));
}

function raw(files) {
  return {
    version: 1,
    generatedAt: '2024-01-03T00:00:00.000Z',
    repo: {
      name: 'demo',
      path: '/tmp/demo',
      branch: 'main',
      commits: files.length,
      files: files.length,
      contributors: 2,
      languages: [],
      since: null,
    },
    files,
    commits: commits(),
  };
}

function file(path, loc, extra = {}) {
  return {
    path,
    name: path.split('/').pop(),
    language: 'JavaScript',
    color: '#8fa5c8',
    loc,
    additions: loc,
    deletions: 0,
    commits: 2,
    contributors: ['Ada'],
    lastCommit: '2024-01-03T00:00:00.000Z',
    ...extra,
  };
}

const MIXED = raw([
  file('src/a.js', 100),
  file('src/b.js', 50),
  file('docs/guide.md', 20),
  file('assets/logo.svg', 10),
]);

test('layout is deterministic for identical input', () => {
  const left = layout(MIXED);
  const right = layout(MIXED);
  assert.deepEqual(left, right);
  assert.equal(left.repo.name, 'demo');
  assert.equal(left.districts.length, 3);
  assert.ok(left.districts.some((district) => district.id === 'src'));
  assert.ok(left.buildings.every((building) => Number.isFinite(building.height)));
});

test('layout does not mutate its input', () => {
  const input = raw([file('src/a.js', 10)]);
  const snapshot = JSON.stringify(input);
  layout(input);
  assert.equal(JSON.stringify(input), snapshot);
});

test('empty repository produces a safe, renderable city', () => {
  const empty = {
    repo: { name: 'empty', path: '/tmp/empty', branch: 'main', commits: 0, files: 0, contributors: 0, languages: [], since: null },
    files: [],
    commits: [],
  };
  const city = layout(empty);
  assert.equal(city.buildings.length, 0);
  assert.equal(city.landmarks.length, 0);
  assert.equal(city.timeline.length, 0);
  assert.ok(Array.isArray(city.districts));
  assert.ok(Array.isArray(city.parks));
  assert.ok(Array.isArray(city.roads));
  assert.ok(city.roads.length > 0, 'a ring road still exists');
});

test('docs and assets become parks instead of buildings', () => {
  const city = layout(MIXED);
  assert.ok(city.parks.length >= 2);
  assert.ok(city.parks.some((park) => park.w > 0 && park.h > 0));
  assert.ok(city.buildings.every((building) => !building.path.startsWith('docs/')));
  assert.ok(city.buildings.every((building) => !building.path.startsWith('assets/')));
});

test('truncated districts emit synthetic "+N more files" buildings', () => {
  const city = layout(raw([
    file('src/a.js', 100),
    file('src/b.js', 80),
    file('lib/c.js', 60),
    file('lib/d.js', 40),
  ]), { maxBuildings: 2 });
  assert.ok(city.buildings.some((b) => /more files/.test(b.name)),
    'a synthetic building accounts for the omitted files');
  assert.ok(city.buildings.length <= 2);
});

test('timeline is capped at 500 commits', () => {
  const source = raw([file('src/a.js', 10)]);
  source.commits = commits(620);
  const city = layout(source);
  assert.equal(city.timeline.length, 500);
  assert.equal(city.timeline[0].hash, 'h0');
  assert.equal(city.timeline[499].hash, 'h619');
  assert.ok(city.timeline.every((item) => typeof item.index === 'number'));
});

test('analyze normalizes a collectGitData-shaped report', () => {
  const report = analyze({ ...MIXED, generatedAt: '2024-01-01T00:00:00.000Z' });
  assert.equal(report._gitropolisReport, true);
  assert.equal(report.meta.title, 'demo — a city built from code');
  assert.equal(report.repo.name, 'demo');
  assert.ok(report.meta.backlink.includes('gitropolis'));
});
