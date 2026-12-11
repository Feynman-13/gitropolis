'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { renderHtml, escapeHtml, escapeJson } = require('../lib/render.js');
const { layout } = require('../lib/layout.js');

function cityWithName(name) {
  return layout({
    repo: { name, path: '/d', branch: 'main', commits: 1, files: 1, contributors: 1, languages: [], since: null },
    meta: { title: `${name} — a city built from code` },
    files: [{ path: 'src/a.js', loc: 10, color: '#fff', commits: 1, contributors: ['Ada'] }],
    commits: [{ hash: 'h', date: '2024-01-01T00:00:00.000Z', author: 'Ada', message: 'm', filesChanged: 1 }],
  });
}

test('escapeHtml and escapeJson cover dangerous characters', () => {
  assert.equal(escapeHtml('<script>&"'), '&lt;script&gt;&amp;&quot;');
  assert.equal(escapeJson('</script>\u2028\u2029&'),
    '"\\u003c/script\\u003e\\u2028\\u2029\\u0026"');
  assert.equal(escapeJson('<'), '"\\u003c"');
});

test('renderHtml produces a fully self-contained document', () => {
  const html = renderHtml(cityWithName('demo'));
  assert.match(html, /^<!doctype html>/i);
  assert.ok(html.includes('<style>') && html.includes('</style>'), 'CSS is inline');
  assert.ok(html.includes('<script>') && html.includes('</script>'), 'JS is inline');
  assert.ok(html.includes('window.GitropolisCity'), 'engine source is embedded');
  assert.ok(html.includes('window.__CITY__'), 'city data is embedded');
  assert.ok(!/<script[^>]+\bsrc\s*=/i.test(html), 'no external scripts');
  assert.ok(!/<link[^>]+\bhref\s*=\s*["']https?:/i.test(html), 'no external stylesheets');
  assert.ok(html.includes('@media'), 'responsive layout rules exist');
  assert.ok(html.includes('Made with Gitropolis'), 'backlink footer exists');
  assert.ok(html.includes('<meta name="viewport"'), 'viewport meta exists');
});

test('renderHtml escapes untrusted city data', () => {
  const evil = '<script>alert("xss")</script>';
  const html = renderHtml(cityWithName(evil));
  assert.ok(!html.includes(evil), 'raw script tag never reaches the document');
  assert.ok(html.includes('\\u003cscript\\u003e'), 'embedded JSON uses unicode escapes');
  assert.ok(!html.includes('\u2028') && !html.includes('\u2029'));
});

test('renderHtml tolerates malformed and empty cities', () => {
  assert.doesNotThrow(() => renderHtml({}));
  assert.doesNotThrow(() => renderHtml(null));
  const html = renderHtml({});
  assert.match(html, /^<!doctype html>/i);
});
