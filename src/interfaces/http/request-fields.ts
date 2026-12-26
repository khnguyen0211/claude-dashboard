// Typed access to fields of a JSON request body. A field of the wrong type is INVALID_REQUEST,
// so controllers never pass unchecked client data (e.g. an object where a path is expected) on.
import { DomainError } from '../../domain/shared/domain-error.ts';
import type { JsonObject } from './request-body.ts';

function invalid(): never {
  throw new DomainError('INVALID_REQUEST');
}

/** String or undefined (absent / null). */
export function optionalString(body: JsonObject, key: string): string | undefined {
  const value = body[key];
  if (value === undefined || value === null) return undefined;
  return typeof value === 'string' ? value : invalid();
}

export function requiredString(body: JsonObject, key: string): string {
  return optionalString(body, key) ?? invalid();
}

/** Booleans only; absent = false. */
export function optionalBoolean(body: JsonObject, key: string): boolean {
  const value = body[key];
  if (value === undefined || value === null) return false;
  return typeof value === 'boolean' ? value : invalid();
}

/** Array of integers, or undefined when absent. */
export function optionalIntegerArray(body: JsonObject, key: string): number[] | undefined {
  const value = body[key];
  if (value === undefined || value === null) return undefined;
  if (!Array.isArray(value) || !value.every((n) => Number.isInteger(n))) return invalid();
  return value as number[];
}

/** A whole number ≥ 0; absent = 0. */
export function optionalCount(body: JsonObject, key: string): number {
  const value = body[key];
  if (value === undefined || value === null) return 0;
  return Number.isInteger(value) && (value as number) >= 0 ? (value as number) : invalid();
}

/** A nested JSON object passed through untouched (e.g. a WebAuthn assertion), or undefined. */
export function optionalObject(body: JsonObject, key: string): JsonObject | undefined {
  const value = body[key];
  if (value === undefined || value === null) return undefined;
  return typeof value === 'object' && !Array.isArray(value) ? (value as JsonObject) : invalid();
}

/** A whole number ≥ 0 in the query string (`?before=20`), or null when absent. */
export function optionalQueryIndex(query: URLSearchParams, key: string): number | null {
  const value = query.get(key);
  if (value === null || value === '') return null;
  return /^\d{1,9}$/.test(value) ? Number(value) : invalid();
}

/** Boolean when present, undefined when absent (an "unchanged" field of an update). */
export function maybeBoolean(body: JsonObject, key: string): boolean | undefined {
  const value = body[key];
  if (value === undefined || value === null) return undefined;
  return typeof value === 'boolean' ? value : invalid();
}
