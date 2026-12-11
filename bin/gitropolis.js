#!/usr/bin/env node
'use strict';

/** Gitropolis command-line entry point. */

const path = require('node:path');
const childProcess = require('node:child_process');
const { VERSION, colors, printHelp, printVersion } = require('./cli-help.js');
const { run } = require('../index.js');

const EXIT_USAGE = 1;
const EXIT_ANALYSIS = 2;

class UsageError extends Error {}

function parseArgs(argv) {
  const options = {
    repo: '.',
    output: 'city.html',
    poster: null,
    json: null,
    theme: 'day',
    since: null,
    exclude: [],
    maxBuildings: 1200,
    districts: 24,
    open: false,
    help: false,
    version: false,
  };
  const args = Array.isArray(argv) ? argv.slice() : [];
  let positionalSeen = false;

  function valueFor(index, flag) {
    const next = args[index + 1];
    if (next === undefined || next.startsWith('-')) {
      throw new UsageError(`Missing value for ${flag}`);
    }
    return next;
  }

  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    switch (arg) {
      case '-h':
      case '--help':
        options.help = true;
        break;
      case '-v':
      case '--version':
        options.version = true;
        break;
      case '-o':
      case '--output':
        options.output = valueFor(i, arg);
        i += 1;
        break;
      case '--poster':
        options.poster = valueFor(i, arg);
        i += 1;
        break;
      case '--json':
        options.json = valueFor(i, arg);
        i += 1;
        break;
      case '--theme': {
        const value = valueFor(i, arg);
        if (value !== 'day' && value !== 'night') {
          throw new UsageError(`Invalid theme "${value}" — expected day or night`);
        }
        options.theme = value;
        i += 1;
        break;
      }
      case '--since':
        options.since = valueFor(i, arg);
        i += 1;
        break;
      case '--exclude': {
        const raw = valueFor(i, arg);
        const patterns = raw.split(',').map((item) => item.trim()).filter(Boolean);
        if (patterns.length === 0) throw new UsageError('Missing glob patterns for --exclude');
        options.exclude.push(...patterns);
        i += 1;
        break;
      }
      case '--max-buildings': {
        const raw = valueFor(i, arg);
        const parsed = Number.parseInt(raw, 10);
        if (!Number.isFinite(parsed) || parsed < 1) {
          throw new UsageError(`Invalid --max-buildings value "${raw}"`);
        }
        options.maxBuildings = parsed;
        i += 1;
        break;
      }
      case '--districts': {
        const raw = valueFor(i, arg);
        const parsed = Number.parseInt(raw, 10);
        if (!Number.isFinite(parsed) || parsed < 1) {
          throw new UsageError(`Invalid --districts value "${raw}"`);
        }
        options.districts = parsed;
        i += 1;
        break;
      }
      case '--open':
        options.open = true;
        break;
      default:
        if (arg.startsWith('-')) throw new UsageError(`Unknown option: ${arg}`);
        if (positionalSeen) throw new UsageError(`Unexpected extra argument: ${arg}`);
        options.repo = arg;
        positionalSeen = true;
        break;
    }
  }
  return options;
}

function openInBrowser(filePath) {
  const target = path.resolve(filePath);
  const platform = process.platform;
  let command;
  let args;
  if (platform === 'win32') {
    command = 'cmd';
    args = ['/c', 'start', '""', target];
  } else if (platform === 'darwin') {
    command = 'open';
    args = [target];
  } else {
    command = 'xdg-open';
    args = [target];
  }
  try {
    const child = childProcess.spawn(command, args, {
      detached: true,
      stdio: 'ignore',
      windowsHide: true,
    });
    if (typeof child.unref === 'function') child.unref();
    return true;
  } catch (_error) {
    return false;
  }
}

function main(argv = process.argv.slice(2), io = process) {
  const stdout = io.stdout || process.stdout;
  const stderr = io.stderr || process.stderr;

  let options;
  try {
    options = parseArgs(argv);
  } catch (error) {
    stderr.write(`${colors.red('Error:')} ${error.message}\n\n`);
    printHelp(stderr);
    return EXIT_USAGE;
  }

  if (options.help) {
    printHelp(stdout);
    return 0;
  }
  if (options.version) {
    printVersion(stdout);
    return 0;
  }

  stdout.write(`${colors.cyan('Gitropolis')} ${colors.dim(VERSION)} — building your city…\n`);
  try {
    const result = run(options);
    const { city } = result;
    const repo = city.repo || {};
    stdout.write(colors.green('✓ ') + `Analyzed ${colors.bold(String(repo.files || 0))} files, ` +
      `${colors.bold(String(repo.commits || 0))} commits, ` +
      `${colors.bold(String((city.districts || []).length))} districts\n`);
    Object.keys(result.outputs).forEach((key) => {
      stdout.write(colors.green('✓ ') + `${key}: ${colors.cyan(result.outputs[key])}\n`);
    });
    if (options.open && result.outputs.html) {
      if (openInBrowser(result.outputs.html)) {
        stdout.write(colors.dim('  Opened in your browser.\n'));
      } else {
        stdout.write(colors.yellow('  Could not open the browser automatically.\n'));
      }
    }
    stdout.write(colors.dim('  Your codebase is a city. Explore it.\n'));
    return 0;
  } catch (error) {
    stderr.write(`${colors.red('Error:')} ${error && error.message ? error.message : String(error)}\n`);
    return EXIT_ANALYSIS;
  }
}

if (require.main === module) {
  process.exitCode = main();
}

module.exports = { main, parseArgs, openInBrowser, UsageError, EXIT_USAGE, EXIT_ANALYSIS };
