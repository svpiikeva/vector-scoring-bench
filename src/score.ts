import type { VectorRecord } from './vectors.ts';

export interface ScoredRecord {
  id: string;
  score: number;
}

export interface BenchmarkSummary {
  iterations: number;
  dimension: number;
  records: number;
  p50: number;
  p95: number;
  top: ScoredRecord[];
}

export function dot(left: number[], right: number[]): number {
  if (left.length !== right.length) {
    throw new RangeError('vectors must have the same dimension');
  }
  let total = 0;
  for (let index = 0; index < left.length; index += 1) {
    total += left[index] * right[index];
  }
  return total;
}

export function norm(vector: number[]): number {
  let total = 0;
  for (const value of vector) {
    total += value * value;
  }
  return Math.sqrt(total);
}

export function cosine(left: number[], right: number[]): number {
  const denominator = norm(left) * norm(right);
  if (denominator === 0) {
    throw new RangeError('cosine is undefined for a zero vector');
  }
  return dot(left, right) / denominator;
}

export function scoreRecords(query: VectorRecord, records: VectorRecord[]): ScoredRecord[] {
  return records
    .map((record) => ({ id: record.id, score: cosine(query.vector, record.vector) }))
    .sort((left, right) => right.score - left.score || left.id.localeCompare(right.id));
}

export function percentile(values: number[], p: number): number {
  if (values.length === 0) {
    throw new RangeError('percentile needs at least one sample');
  }
  if (!(p > 0 && p <= 1)) {
    throw new RangeError('percentile must be in (0, 1]');
  }
  const sorted = [...values].sort((left, right) => left - right);
  const index = Math.ceil(p * sorted.length) - 1;
  return sorted[Math.min(sorted.length - 1, Math.max(0, index))];
}

export function benchmark(
  query: VectorRecord,
  records: VectorRecord[],
  iterations: number,
  topN: number,
): BenchmarkSummary {
  if (!Number.isInteger(iterations) || iterations < 1) {
    throw new RangeError('iterations must be a positive integer');
  }
  if (!Number.isInteger(topN) || topN < 1) {
    throw new RangeError('topN must be a positive integer');
  }
  const warmup = Math.min(5, iterations);
  for (let index = 0; index < warmup; index += 1) {
    scoreRecords(query, records);
  }
  const samples: number[] = [];
  let last: ScoredRecord[] = [];
  for (let index = 0; index < iterations; index += 1) {
    const start = process.hrtime.bigint();
    last = scoreRecords(query, records);
    const end = process.hrtime.bigint();
    samples.push(Number(end - start) / 1_000_000);
  }
  return {
    iterations,
    dimension: query.vector.length,
    records: records.length,
    p50: percentile(samples, 0.5),
    p95: percentile(samples, 0.95),
    top: last.slice(0, Math.min(topN, last.length)),
  };
}
