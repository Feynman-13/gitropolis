'use strict';

/**
 * Gitropolis — deterministic city layout.
 *
 * analyze() enriches raw git data into the version-1 report shape; layout()
 * turns that report into the geometric city consumed by the browser engine.
 * No randomness is used: identical input always yields an identical city.
 */

const path = require('node:path');
const {
  collectGitData, languageFor, colorFor, normalizePath, sampleEvenly,
} = require('./git.js');

const BACKLINK = 'https://github.com/Feynman-13/gitropolis';
const DEFAULT_MAX_BUILDINGS = 1200;
const DEFAULT_MAX_DISTRICTS = 24;
const TIMELINE_CAP = 500;

const DISTRICT_COLORS = [
  '#4f7cff', '#a06bff', '#ff6b9d', '#37c9a8', '#ffb84d', '#5bc0eb',
  '#ff8a5b', '#8bd450', '#c77dff', '#4dd0e1', '#f6789a', '#9ad676',
  '#6c8cff', '#ff9f68', '#59c2b0', '#d18cff',
];

const LANDMARK_COLORS = ['#ff8bd1', '#ffd166', '#7ae7c7'];

const GREEN_EXTENSIONS = new Set([
  'md', 'markdown', 'txt', 'rst', 'adoc', 'png', 'jpg', 'jpeg', 'gif',
  'svg', 'webp', 'ico', 'bmp', 'pdf', 'license', 'ai', 'sketch',
]);
const GREEN_PREFIXES = ['docs', 'doc', 'assets', 'asset', 'images', 'image', 'img', 'static', 'media'];

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function toInteger(value, fallback) {
  const parsed = Number.parseInt(String(value == null ? '' : value), 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function districtIdFor(filePath) {
  const normalized = normalizePath(filePath);
  const first = normalized.split('/')[0];
  return first || 'root';
}

function isGreenPath(filePath) {
  const normalized = normalizePath(filePath).toLowerCase();
  const parts = normalized.split('/');
  if (parts.some((part) => GREEN_PREFIXES.includes(part))) return true;
  const base = path.posix.basename(normalized);
  const dot = base.lastIndexOf('.');
  const extension = dot > 0 ? base.slice(dot + 1) : '';
  if (GREEN_EXTENSIONS.has(extension)) return true;
  return ['license', 'readme', 'changelog', 'contributing', 'notice', 'authors'].includes(base);
}

function isValidDate(value) {
  if (!value) return false;
  return Number.isFinite(Date.parse(String(value)));
}

/** Build the capped, chronological timeline shared by analyze() and layout(). */
function buildTimeline(commits) {
  const list = sampleEvenly(Array.isArray(commits) ? commits : [], TIMELINE_CAP);
  return list.map((commit, index) => {
    const changed = Array.isArray(commit.files) && commit.files.length
      ? commit.files
      : Array.isArray(commit.filesChangedPaths) ? commit.filesChangedPaths : [];
    const districtId = changed.length ? districtIdFor(changed[0].path || changed[0]) : 'root';
    return {
      index,
      hash: commit.hash || '',
      date: commit.date || '',
      author: commit.author || 'Unknown',
      message: commit.message || '',
      filesChanged: changed.length || (commit.filesChanged || 0),
      districtId,
    };
  });
}

/**
 * Turn a repo path or raw collected data into the normalized version-1 report.
 */
function analyze(input = '.', opts = {}) {
  const options = opts || {};
  let data = input;
  if (typeof input === 'string' || input == null) {
    data = collectGitData(typeof input === 'string' ? input : '.', options);
  }
  if (data && data._gitropolisReport === true) return data;
  data = data || {};

  const repo = data.repo || {};
  const repoName = repo.name || data.repoName || path.basename(path.resolve(data.repoPath || '.')) || 'repo';
  const repoPath = data.repoPath || repo.path || '.';
  const files = Array.isArray(data.files) ? data.files : [];
  const commits = Array.isArray(data.commits) ? data.commits : [];
  const timeline = buildTimeline(commits);

  const contributorMap = new Map();
  for (const entry of Array.isArray(data.shortlog) ? data.shortlog : []) {
    const name = String(entry.name || 'Unknown').trim() || 'Unknown';
    contributorMap.set(name, (contributorMap.get(name) || 0) + toInteger(entry.count, 0));
  }
  for (const commit of commits) {
    const name = String(commit.author || 'Unknown').trim() || 'Unknown';
    if (!contributorMap.has(name)) contributorMap.set(name, 0);
    contributorMap.set(name, contributorMap.get(name) + 1);
  }
  const contributors = Array.from(contributorMap.entries())
    .map(([name, count]) => ({ name, commits: count }))
    .sort((a, b) => b.commits - a.commits || a.name.localeCompare(b.name));

  const normalizedFiles = files.map((file, index) => {
    const filePath = normalizePath(file.path || '');
    const language = file.language || languageFor(filePath);
    return {
      id: `f${index + 1}`,
      path: filePath,
      name: file.name || path.posix.basename(filePath) || filePath,
      districtId: districtIdFor(filePath),
      language,
      color: file.color || colorFor(language),
      loc: Math.max(0, toInteger(file.loc, 0)),
      additions: Math.max(0, toInteger(file.additions, 0)),
      deletions: Math.max(0, toInteger(file.deletions, 0)),
      commits: Math.max(0, toInteger(file.commits, 0)),
      contributors: Array.isArray(file.contributors) ? file.contributors.slice() : [],
      firstCommit: file.firstCommit || null,
      lastCommit: file.lastCommit || null,
    };
  });

  const commitCount = toInteger(repo.commits, 0) || toInteger(data.commitCount, 0) || commits.length;
  const since = isValidDate(repo.since)
    ? repo.since
    : (isValidDate(timeline.length ? timeline[0].date : '')
      ? timeline[0].date
      : (isValidDate(data.generatedAt) ? data.generatedAt : new Date().toISOString()));

  const languages = Array.isArray(repo.languages)
    ? repo.languages.map((item) => ({
      name: item.name || 'Other',
      bytes: Math.max(0, toInteger(item.bytes, 0)),
      color: item.color || colorFor(item.name || 'Other'),
      percent: Number.isFinite(item.percent) ? item.percent : 0,
    }))
    : [];

  return {
    _gitropolisReport: true,
    version: 1,
    generatedAt: isValidDate(data.generatedAt) ? data.generatedAt : new Date().toISOString(),
    repo: {
      name: repoName,
      path: repoPath,
      branch: repo.branch || 'HEAD',
      commits: commitCount,
      files: toInteger(repo.files, 0) || normalizedFiles.length,
      contributors: contributors.length || toInteger(repo.contributors, 0),
      languages,
      since,
    },
    meta: {
      title: `${repoName} — a city built from code`,
      subtitle: 'Generated by Gitropolis',
      backlink: BACKLINK,
    },
    files: normalizedFiles,
    commits,
    contributors,
    timeline,
    truncated: Boolean(data.truncated),
    totalTrackedFiles: toInteger(data.totalTrackedFiles, 0) || normalizedFiles.length,
  };
}

/** Compute first/peak timeline indices for every file path in one pass. */
function computeTimelineIndices(timeline, wantedPaths) {
  const result = new Map();
  const running = new Map();
  const peak = new Map();
  for (const file of wantedPaths) {
    result.set(file, { first: 0, peak: 0 });
    running.set(file, 0);
    peak.set(file, -Infinity);
  }
  for (const commit of timeline) {
    const touched = new Set();
    for (const changed of Array.isArray(commit.files) ? commit.files : []) {
      const filePath = normalizePath(changed && changed.path);
      if (!wantedPaths.has(filePath)) continue;
      touched.add(filePath);
      // Running "size" grows with net additions only; deletions shrink it.
      const net = toInteger(changed.added, 0) - toInteger(changed.deleted, 0);
      running.set(filePath, Math.max(0, (running.get(filePath) || 0) + net));
    }
    for (const filePath of touched) {
      const indices = result.get(filePath);
      if (indices.first === 0 && commit.index > 0) indices.first = commit.index;
      if ((running.get(filePath) || 0) > (peak.get(filePath) || -Infinity)) {
        peak.set(filePath, running.get(filePath));
        indices.peak = commit.index;
      }
    }
  }
  return result;
}

/**
 * Produce the complete version-1 city object.
 * Options: { maxBuildings, districts, since, maxFiles }.
 */
function layout(input = '.', opts = {}) {
  const options = opts || {};
  const report = analyze(input, options);
  const maxBuildings = toInteger(options.maxBuildings, DEFAULT_MAX_BUILDINGS);
  const maxDistricts = toInteger(options.districts, DEFAULT_MAX_DISTRICTS);

  const timeline = report.timeline;
  const timelineLength = Math.max(1, timeline.length);

  // 1. Group files by their first path segment.
  const groups = new Map();
  for (const file of report.files) {
    const id = districtIdFor(file.path);
    if (!groups.has(id)) groups.set(id, []);
    groups.get(id).push(file);
  }

  // 2. Sort by file count, keep the largest N districts, fold the rest into "other".
  const sortedIds = Array.from(groups.keys()).sort((a, b) =>
    groups.get(b).length - groups.get(a).length || a.localeCompare(b));
  const keptIds = sortedIds.slice(0, maxDistricts);
  const overflowIds = sortedIds.slice(maxDistricts);
  if (overflowIds.length) {
    const extra = [];
    for (const id of overflowIds) extra.push(...groups.get(id));
    groups.set('other', extra);
    keptIds.push('other');
  }
  const districtIds = keptIds.length ? keptIds : ['root'];
  if (!groups.has(districtIds[0])) groups.set(districtIds[0], []);

  // 3. Determine plot sizes and lay them out on a grid with 2-tile roads.
  const plotById = new Map();
  districtIds.forEach((id, index) => {
    const count = Math.max(1, groups.get(id).length);
    const side = Math.sqrt(count);
    const w = clamp(Math.ceil(side * 1.5) + 2, 6, 22);
    const h = clamp(Math.ceil(side * 1.1) + 2, 5, 18);
    plotById.set(id, { id, index, count, w, h, x: 0, y: 0, green: false });
  });

  for (const plot of plotById.values()) {
    plot.green = groups.get(plot.id).length > 0
      && groups.get(plot.id).every((file) => isGreenPath(file.path));
  }

  const cols = Math.max(1, Math.ceil(Math.sqrt(plotById.size)));
  const maxW = Math.max(...Array.from(plotById.values()).map((plot) => plot.w), 6);
  const maxH = Math.max(...Array.from(plotById.values()).map((plot) => plot.h), 5);
  const cellW = maxW + 3;
  const cellH = maxH + 3;
  districtIds.forEach((id, index) => {
    const plot = plotById.get(id);
    const col = index % cols;
    const row = Math.floor(index / cols);
    plot.x = col * cellW;
    plot.y = row * cellH;
  });

  // District commit counts for traffic intensity.
  const districtCommits = new Map();
  for (const id of districtIds) districtCommits.set(id, 0);
  for (const commit of timeline) {
    const id = districtIds.includes(commit.districtId) ? commit.districtId : null;
    if (id) districtCommits.set(id, districtCommits.get(id) + 1);
  }
  const maxCommits = Math.max(1, ...Array.from(districtCommits.values()));

  const districts = districtIds.map((id, index) => {
    const plot = plotById.get(id);
    const fileCount = groups.get(id).length;
    const loc = groups.get(id).reduce((sum, file) => sum + file.loc, 0);
    return {
      id,
      name: id === 'root' ? '(root)' : id,
      path: id === 'root' ? '' : id,
      x: plot.x,
      y: plot.y,
      w: plot.w,
      h: plot.h,
      fileCount,
      loc,
      commitCount: districtCommits.get(id) || 0,
      color: DISTRICT_COLORS[index % DISTRICT_COLORS.length],
    };
  });

  // 4. Select buildings by LOC with room reserved for "+N more files" markers.
  const allFiles = report.files.slice().sort((a, b) =>
    b.loc - a.loc || b.commits - a.commits || a.path.localeCompare(b.path));
  const reserve = Math.min(districtIds.length, Math.floor(maxBuildings / 2));
  const realBudget = Math.max(0, maxBuildings - reserve);
  const keptFiles = allFiles.slice(0, realBudget);
  const keptByDistrict = new Map();
  for (const id of districtIds) keptByDistrict.set(id, []);
  for (const file of keptFiles) {
    const id = districtIds.includes(file.districtId) ? file.districtId : districtIds[0];
    keptByDistrict.get(id).push(file);
  }

  const wantedPaths = new Set(keptFiles.map((file) => file.path));
  const indices = computeTimelineIndices(timeline, wantedPaths);
  const globalMaxLoc = Math.max(1, ...report.files.map((file) => file.loc));

  const buildings = [];
  let buildingIndex = 1;
  for (const district of districts) {
    const plot = plotById.get(district.id);
    if (plot.green) continue;
    const files = keptByDistrict.get(district.id) || [];
    if (!files.length) continue;

    const count = files.length;
    const gridCols = Math.max(1, Math.min(plot.w - 1, Math.ceil(Math.sqrt(count)) + 1));
    const usedWidth = Math.min(gridCols, count);
    const startX = plot.x + Math.max(1, Math.floor((plot.w - usedWidth) / 2));
    const startY = plot.y + 1;
    let cursorX = startX;
    let cursorY = startY;

    const largeThreshold = Math.max(1, Math.ceil(count * 0.05));
    files.forEach((file, fileIndex) => {
      const large = fileIndex < largeThreshold;
      const size = large ? 2 : 1;
      if (cursorX + size > plot.x + plot.w - 1) {
        cursorX = startX;
        cursorY += large ? 2 : 1;
      }
      const height = clamp(Math.round((file.loc / globalMaxLoc) * 110), 8, 130);
      const indexInfo = indices.get(file.path) || { first: 0, peak: 0 };
      buildings.push({
        id: `b${buildingIndex++}`,
        districtId: district.id,
        path: file.path,
        name: file.name,
        x: cursorX,
        y: cursorY,
        w: size,
        d: size,
        height,
        color: file.color,
        language: file.language,
        loc: file.loc,
        commits: file.commits,
        lastCommit: file.lastCommit,
        contributors: file.contributors,
        firstCommitIndex: clamp(indexInfo.first, 0, timelineLength - 1),
        peakCommitIndex: clamp(indexInfo.peak, 0, timelineLength - 1),
        isLandmark: false,
      });
      cursorX += size;
      if (size === 2) cursorX += 1;
      if (cursorY > plot.y + plot.h - 1) {
        cursorY = plot.y + 1;
        cursorX = startX;
      }
    });

    const dropped = (groups.get(district.id).length || 0) - files.length;
    if (dropped > 0 && buildings.length < maxBuildings) {
      buildings.push({
        id: `b${buildingIndex++}`,
        districtId: district.id,
        path: `${district.id === 'root' ? '' : district.id + '/'}+${dropped} more files`,
        name: `+${dropped} more files`,
        x: plot.x + Math.max(1, plot.w - 3),
        y: plot.y + Math.max(1, plot.h - 3),
        w: 2,
        d: 2,
        height: clamp(Math.round(Math.log2(dropped + 2) * 14), 12, 70),
        color: '#94a3b8',
        language: 'Other',
        loc: 0,
        commits: 0,
        lastCommit: null,
        contributors: [],
        firstCommitIndex: timelineLength - 1,
        peakCommitIndex: timelineLength - 1,
        isLandmark: false,
      });
    }
  }

  // 5. Parks for documentation / asset-only districts.
  const parks = [];
  for (const district of districts) {
    const plot = plotById.get(district.id);
    if (plot.green) {
      parks.push({ x: plot.x, y: plot.y, w: plot.w, h: plot.h });
    }
  }

  // 6. Roads: a ring around each plot plus avenues between adjacent plots.
  const roads = [];
  function addRoad(x1, y1, x2, y2, districtId, width) {
    if (x1 === x2 && y1 === y2) return;
    const commits = districtCommits.has(districtId) ? districtCommits.get(districtId) : 0;
    roads.push({
      x1, y1, x2, y2,
      width: width || 2,
      traffic: clamp(commits / maxCommits, 0.05, 1),
    });
  }
  for (const district of districts) {
    const plot = plotById.get(district.id);
    const x = plot.x;
    const y = plot.y;
    const w = plot.w;
    const h = plot.h;
    addRoad(x, y, x + w, y, district.id, 2);
    addRoad(x + w, y, x + w, y + h, district.id, 2);
    addRoad(x + w, y + h, x, y + h, district.id, 2);
    addRoad(x, y + h, x, y, district.id, 2);
  }
  for (let i = 0; i < districtIds.length; i += 1) {
    const a = plotById.get(districtIds[i]);
    for (let j = i + 1; j < districtIds.length; j += 1) {
      const b = plotById.get(districtIds[j]);
      const sameRow = Math.floor(i / cols) === Math.floor(j / cols);
      const sameCol = (i % cols) === (j % cols);
      if (sameRow && b.x === a.x + a.w + 3) {
        const y = a.y + Math.floor(a.h / 2);
        addRoad(a.x + a.w, y, b.x, y, districtIds[i], 3);
      } else if (sameCol && b.y === a.y + a.h + 3) {
        const x = a.x + Math.floor(a.w / 2);
        addRoad(x, a.y + a.h, x, b.y, districtIds[i], 3);
      }
    }
  }

  // 7. Landmarks: top three contributors at the centre of the largest district.
  const landmarks = [];
  const home = districts.slice().sort((a, b) =>
    (b.w * b.h) - (a.w * a.h) || b.fileCount - a.fileCount || a.id.localeCompare(b.id))[0];
  if (home && report.contributors.length) {
    const plot = plotById.get(home.id);
    const cx = plot.x + Math.floor(plot.w / 2);
    const cy = plot.y + Math.floor(plot.h / 2);
    const offsets = [[0, 0], [-2, 1], [2, -1]];
    report.contributors.slice(0, 3).forEach((contributor, index) => {
      landmarks.push({
        id: `l${index + 1}`,
        name: contributor.name,
        x: cx + offsets[index][0],
        y: cy + offsets[index][1],
        height: clamp(45 + (3 - index) * 6, 40, 70),
        color: LANDMARK_COLORS[index % LANDMARK_COLORS.length],
        commits: contributor.commits,
      });
    });
  }

  // 8. Timeline entries with district attribution.
  const finalTimeline = timeline.map((entry) => ({
    index: entry.index,
    hash: entry.hash,
    date: entry.date,
    author: entry.author,
    message: entry.message,
    filesChanged: entry.filesChanged,
    districtId: districtIds.includes(entry.districtId) ? entry.districtId : (districtIds[0] || 'root'),
  }));

  return {
    version: 1,
    generatedAt: report.generatedAt,
    repo: report.repo,
    meta: report.meta,
    districts,
    buildings,
    roads,
    landmarks,
    parks,
    timeline: finalTimeline,
  };
}

module.exports = {
  analyze,
  layout,
  buildTimeline,
  districtIdFor,
  isGreenPath,
  computeTimelineIndices,
  BACKLINK,
  DEFAULT_MAX_BUILDINGS,
  DEFAULT_MAX_DISTRICTS,
  TIMELINE_CAP,
};
