import { test } from 'node:test';
import assert from 'node:assert/strict';
import { benchmark, cosine, percentile, scoreRecords } from '../src/score.ts';
import { parseVectorSet, VectorFormatError } from '../src/vectors.ts';

const base = {
  query: { id: 'dns:api', vector: [1, 0] },
  records: [
    { id: 'api-gateway', vector: [1, 0] },
    { id: 'mail-relay', vector: [0, 1] },
    { id: 'cache', vector: [1, 1] },
  ],
};

test('cosine returns unit similarity', () => {
  assert.equal(cosine([1, 0], [1, 0]), 1);
  assert.equal(cosine([1, 0], [0, 1]), 0);
  assert.ok(Math.abs(cosine([1, 1], [1, 0]) - Math.SQRT1_2) < 1e-12);
});

test('cosine rejects dimension mismatch', () => {
  assert.throws(() => cosine([1], [1, 2]), RangeError);
});

test('cosine rejects zero vector', () => {
  assert.throws(() => cosine([0, 0], [1, 0]), /zero vector/);
});

test('scoreRecords sorts by score then id', () => {
  const ranked = scoreRecords(base.query, base.records);
  assert.deepEqual(ranked.map((item) => item.id), ['api-gateway', 'cache', 'mail-relay']);
});

test('percentile uses nearest rank', () => {
  const values = [5, 1, 4, 2, 3];
  assert.equal(percentile(values, 0.5), 3);
  assert.equal(percentile(values, 0.95), 5);
  assert.throws(() => percentile([], 0.5), RangeError);
});

test('parseVectorSet validates and trims ids', () => {
  const set = parseVectorSet({
    query: { id: ' dns:api ', vector: [1, 0] },
    records: [{ id: 'api-gateway', vector: [1, 0] }],
  });
  assert.equal(set.query.id, 'dns:api');
  assert.equal(set.records.length, 1);
});

test('parseVectorSet rejects duplicate ids and dimension mismatch', () => {
  assert.throws(
    () => parseVectorSet({
      query: { id: 'q', vector: [1, 0] },
      records: [
        { id: 'a', vector: [1, 0] },
        { id: 'a', vector: [0, 1] },
      ],
    }),
    VectorFormatError,
  );
  assert.throws(
    () => parseVectorSet({
      query: { id: 'q', vector: [1, 0] },
      records: [{ id: 'a', vector: [1] }],
    }),
    /dimension/,
  );
});

test('parseVectorSet rejects a record that repeats the query id', () => {
  assert.throws(
    () => parseVectorSet({
      query: { id: 'dns:api', vector: [1, 0] },
      records: [{ id: 'dns:api', vector: [1, 0] }],
    }),
    /repeats the query id/,
  );
});

test('parseVectorSet rejects non-finite values', () => {
  assert.throws(
    () => parseVectorSet({
      query: { id: 'q', vector: [1, Number.NaN] },
      records: [{ id: 'a', vector: [1, 0] }],
    }),
    VectorFormatError,
  );
});

test('benchmark reports summary and top records', () => {
  const summary = benchmark(base.query, base.records, 5, 2);
  assert.equal(summary.iterations, 5);
  assert.equal(summary.dimension, 2);
  assert.equal(summary.records, 3);
  assert.equal(summary.top.length, 2);
  assert.ok(summary.p50 >= 0);
  assert.ok(summary.p95 >= 0);
});
