'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { renderPoster, escapeXml, WIDTH, HEIGHT } = require('../lib/poster.js');
const { layout } = require('../lib/layout.js');

function city(name = 'demo') {
  return layout({
    repo: {
      name,
      path: '/d',
      branch: 'main',
      commits: 42,
      files: 7,
      contributors: 3,
      languages: [],
      since: null,
    },
    files: [
      { path: 'src/tall.js', loc: 900, color: '#ff8bd1', commits: 20 },
      { path: 'src/short.js', loc: 100, color: '#7ae7c7', commits: 3 },
    ],
    commits: [
      { hash: 'h', date: '2024-01-01T00:00:00.000Z', author: 'Ada', message: 'm', filesChanged: 2 },
    ],
  });
}

test('poster is a 1200x630 standalone SVG', () => {
  const svg = renderPoster(city());
  assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
  assert.equal(WIDTH, 1200);
  assert.equal(HEIGHT, 630);
  assert.ok(svg.includes('width="1200" height="630"'));
  assert.ok(svg.includes('viewBox="0 0 1200 630"'));
  assert.ok(svg.includes('</svg>'));
  assert.ok(svg.includes('42 commits'));
  assert.ok(svg.includes('7 files'));
  assert.ok(svg.includes('Made with Gitropolis'));
  assert.ok(!svg.includes('<script'));
});

test('poster escapes all untrusted text', () => {
  const evil = '<img src=x onerror="alert(1)">&';
  const svg = renderPoster(city(evil));
  assert.ok(!svg.includes('<img'), 'raw markup is not emitted');
  assert.ok(svg.includes('&lt;img'), 'angle brackets are escaped');
  assert.ok(svg.includes('&amp;'), 'ampersands are escaped');
  assert.equal(escapeXml(`<&>"'`), '&lt;&amp;&gt;&quot;&apos;');
});

test('poster supports night theme and malformed input', () => {
  const night = renderPoster(city(), { theme: 'night' });
  assert.ok(night.includes('<circle'), 'night sky has stars');
  assert.ok(night.includes('filter="url(#glow)"'));
  assert.doesNotThrow(() => renderPoster(null));
  assert.doesNotThrow(() => renderPoster({}));
});
