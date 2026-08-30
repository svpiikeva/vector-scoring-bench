# vector-scoring-bench

Vector Scoring Bench measures cosine-similarity scoring over a small JSON vector set. It is intended for comparing parser and scoring changes on one machine, not for ranking ANN indexes.

## Quick start

Run the CLI against a vectors file and collect 200 timed passes:

    node --experimental-strip-types src/cli.ts vectors.json --iters 200

Sample output:

    file: vectors.json
    records: 3
    dimension: 2
    iterations: 200
    p50: 0.006 ms
    p95: 0.011 ms
    top:
      1. api-gateway 1.0000
      2. cache 0.7071
      3. mail-relay 0.0000

The first invocation also serves as a smoke test; `--json` prints the same summary as machine-readable JSON.

## Input format

The file contains one query record and at least one candidate record. Every vector must have the same non-zero dimension.

    {
      "query": { "id": "dns:api", "vector": [1, 0] },
      "records": [
        { "id": "api-gateway", "vector": [1, 0] },
        { "id": "mail-relay", "vector": [0, 1] },
        { "id": "cache", "vector": [1, 1] }
      ]
    }

Record ids must be unique and cannot repeat the query id. Values must be finite numbers. Parse errors return exit code 2 before any timing starts.

## How scoring works

Cosine similarity is the dot product divided by the product of the Euclidean norms. Zero vectors are rejected because the ratio is undefined. The benchmark performs a short warmup, then times full score-and-sort passes. The p95 value uses the nearest-rank method over per-iteration wall-clock samples.

## Options

| Flag | Default | Meaning |
| --- | --- | --- |
| `--iters N` | `100` | Number of timed passes; positive integer. |
| `--top N` | `5` | Number of highest-scoring records to print. |
| `--json` | off | Emit JSON instead of the text report. |

Unknown flags, a missing file, or a non-positive count exit with status 2.

## Output format

Text output reports file, record count, dimension, iteration count, p50, p95, and the top records. JSON output keeps the same fields with `p50Ms` and `p95Ms` names:

    {
      "file": "vectors.json",
      "iterations": 200,
      "records": 3,
      "dimension": 2,
      "p50Ms": 0.006,
      "p95Ms": 0.011,
      "top": [{ "id": "api-gateway", "score": 1 }]
    }

## Development and tests

The project uses Node 22 built-ins and erasable TypeScript only. No packages are installed.

    git clone https://github.com/svpiikeva/vector-scoring-bench.git
    cd vector-scoring-bench
    npm test

`npm test` runs the `node:test` suite. The benchmark is deliberately single-process and single-threaded; it measures scoring overhead, not network or disk performance.
