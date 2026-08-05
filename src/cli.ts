#!/usr/bin/env node
import { pathToFileURL } from 'node:url';
import { readVectorSet, VectorFormatError } from './vectors.ts';
import { benchmark } from './score.ts';
import type { BenchmarkSummary } from './score.ts';

interface CliOptions {
  file: string;
  iters: number;
  top: number;
  json: boolean;
}

const USAGE = `Usage: vbench <vectors.json> [--iters N] [--top N] [--json]`;

function positiveInteger(raw: string, flag: string): number {
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 1) {
    throw new Error(`${flag} expects a positive integer`);
  }
  return value;
}

export function parseArgs(argv: string[]): CliOptions {
  let file = '';
  let iters = 100;
  let top = 5;
  let json = false;
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === '--iters') {
      const raw = argv[index + 1];
      if (raw === undefined) {
        throw new Error('--iters needs a value');
      }
      iters = positiveInteger(raw, '--iters');
      index += 1;
      continue;
    }
    if (arg === '--top') {
      const raw = argv[index + 1];
      if (raw === undefined) {
        throw new Error('--top needs a value');
      }
      top = positiveInteger(raw, '--top');
      index += 1;
      continue;
    }
    if (arg === '--json') {
      json = true;
      continue;
    }
    if (arg.startsWith('-')) {
      throw new Error(`unknown flag ${arg}`);
    }
    if (file !== '') {
      throw new Error('only one vectors file is accepted');
    }
    file = arg;
  }
  if (file === '') {
    throw new Error('missing vectors file');
  }
  return { file, iters, top, json };
}

function textReport(summary: BenchmarkSummary, file: string): string {
  const lines = [
    `file: ${file}`,
    `records: ${summary.records}`,
    `dimension: ${summary.dimension}`,
    `iterations: ${summary.iterations}`,
    `p50: ${summary.p50.toFixed(3)} ms`,
    `p95: ${summary.p95.toFixed(3)} ms`,
    'top:',
  ];
  summary.top.forEach((record, index) => {
    lines.push(`  ${index + 1}. ${record.id} ${record.score.toFixed(4)}`);
  });
  return lines.join('\n');
}

function jsonReport(summary: BenchmarkSummary, file: string): string {
  return JSON.stringify({
    file,
    iterations: summary.iterations,
    records: summary.records,
    dimension: summary.dimension,
    p50Ms: summary.p50,
    p95Ms: summary.p95,
    top: summary.top,
  }, null, 2);
}

export async function main(argv = process.argv.slice(2)): Promise<number> {
  if (argv.includes('--help') || argv.includes('-h')) {
    console.log(USAGE);
    return 0;
  }
  let options: CliOptions;
  try {
    options = parseArgs(argv);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'invalid arguments';
    console.error(`error: ${message}\n${USAGE}`);
    return 2;
  }
  try {
    const set = await readVectorSet(options.file);
    const summary = benchmark(set.query, set.records, options.iters, options.top);
    console.log(options.json ? jsonReport(summary, options.file) : textReport(summary, options.file));
    return 0;
  } catch (error) {
    const message = error instanceof Error ? error.message : 'unexpected failure';
    const known = error instanceof VectorFormatError || error instanceof RangeError;
    console.error(`error: ${message}`);
    return known ? 2 : 1;
  }
}

const invokedPath = process.argv[1];
if (invokedPath !== undefined && import.meta.url === pathToFileURL(invokedPath).href) {
  main().then((code) => {
    process.exitCode = code;
  }).catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  });
}
