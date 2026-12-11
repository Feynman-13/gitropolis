'use strict';

/** Gitropolis public API. */

const fs = require('node:fs');
const path = require('node:path');
const { collectGitData } = require('./lib/git.js');
const { analyze, layout } = require('./lib/layout.js');
const { renderHtml } = require('./lib/render.js');
const { renderPoster } = require('./lib/poster.js');

function writeOutput(filePath, content) {
  const target = path.resolve(filePath);
  const directory = path.dirname(target);
  fs.mkdirSync(directory, { recursive: true });
  fs.writeFileSync(target, content, 'utf8');
  return target;
}

/**
 * Run the full pipeline: collect -> analyze -> layout -> render -> write.
 * Options: { repo, output, poster, json, theme, since, exclude, maxBuildings,
 *            districts, showTraffic, autoTour }.
 */
function run(options = {}) {
  const opts = options && typeof options === 'object' ? options : {};
  const collected = collectGitData(opts.repo || '.', opts);
  const report = analyze(collected, opts);
  const city = layout(report, opts);
  const html = renderHtml(city, opts);

  const outputs = {};
  if (opts.output) outputs.html = writeOutput(opts.output, html);

  let poster = null;
  if (opts.poster) {
    poster = renderPoster(city, opts);
    outputs.poster = writeOutput(opts.poster, poster);
  }

  if (opts.json) {
    outputs.json = writeOutput(opts.json, `${JSON.stringify(city, null, 2)}\n`);
  }

  return { collected, report, city, html, poster, outputs };
}

module.exports = {
  analyze,
  layout,
  renderHtml,
  renderPoster,
  collectGitData,
  run,
};
