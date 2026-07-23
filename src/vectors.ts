import { readFile } from 'node:fs/promises';

export interface VectorRecord {
  id: string;
  vector: number[];
}

export interface VectorSet {
  query: VectorRecord;
  records: VectorRecord[];
}

export class VectorFormatError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'VectorFormatError';
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseRecord(value: unknown, label: string, dimension?: number): VectorRecord {
  if (!isRecord(value)) {
    throw new VectorFormatError(`${label} must be an object`);
  }
  const id = value.id;
  if (typeof id !== 'string' || id.trim() === '') {
    throw new VectorFormatError(`${label}.id must be a non-empty string`);
  }
  const raw = value.vector;
  if (!Array.isArray(raw) || raw.length === 0) {
    throw new VectorFormatError(`${label}.vector must be a non-empty array`);
  }
  const vector: number[] = [];
  for (const item of raw) {
    if (typeof item !== 'number' || !Number.isFinite(item)) {
      throw new VectorFormatError(`${label}.vector must contain only finite numbers`);
    }
    vector.push(item);
  }
  if (dimension !== undefined && vector.length !== dimension) {
    throw new VectorFormatError(`${label}.vector has dimension ${vector.length}, expected ${dimension}`);
  }
  return { id: id.trim(), vector };
}

export function parseVectorSet(input: unknown): VectorSet {
  if (!isRecord(input)) {
    throw new VectorFormatError('root must be an object');
  }
  const query = parseRecord(input.query, 'query');
  if (!Array.isArray(input.records) || input.records.length === 0) {
    throw new VectorFormatError('records must be a non-empty array');
  }
  const dimension = query.vector.length;
  const records = input.records.map((entry, index) => parseRecord(entry, `records[${index}]`, dimension));
  const ids = new Set<string>();
  for (const record of records) {
    if (record.id === query.id) {
      throw new VectorFormatError(`records id ${record.id} repeats the query id`);
    }
    if (ids.has(record.id)) {
      throw new VectorFormatError(`records id ${record.id} is duplicated`);
    }
    ids.add(record.id);
  }
  return { query, records };
}

export async function readVectorSet(path: string): Promise<VectorSet> {
  let text: string;
  try {
    text = await readFile(path, 'utf8');
  } catch (error) {
    const reason = error instanceof Error ? error.message : 'unknown read error';
    throw new VectorFormatError(`cannot read ${path}: ${reason}`);
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new VectorFormatError(`${path} is not valid JSON`);
  }
  return parseVectorSet(parsed);
}
