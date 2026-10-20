// Did Claude Code change its transcript format (decision 50)? Looks at the newest lines (the last 512 KB) of the few
// newest transcripts for line types the parser does not know (transcript-line-types.json). Type names only, never
// content; bounded reads, because the compatibility report also answers the dashboard's API.
// A warning for `claude-switch doctor`, never a banner (decision 10/10/2026): the conversation list still works,
// unknown lines are skipped, and resume / fork never depend on them.
import fs from 'node:fs';
import path from 'node:path';
import type { CompatibilityIssue } from '../../../application/ports/claude-compatibility.ts';
import { TranscriptLineParser } from './transcript-line-parser.ts';

const SAMPLE_FILES = 5;
const MAX_TYPES_SHOWN = 5;
const TAIL_BYTES = 512 * 1024;

function newestTranscripts(projectsDir: string): string[] {
  let dirs: string[];
  try {
    dirs = fs
      .readdirSync(projectsDir, { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => path.join(projectsDir, d.name));
  } catch {
    return [];
  }
  const files = dirs.flatMap((dir) => {
    try {
      return fs
        .readdirSync(dir)
        .filter((n) => n.endsWith('.jsonl'))
        .map((n) => path.join(dir, n));
    } catch {
      return [];
    }
  });
  const mtime = (f: string) => fs.statSync(f, { throwIfNoEntry: false })?.mtimeMs ?? 0;
  return files.sort((a, b) => mtime(b) - mtime(a)).slice(0, SAMPLE_FILES);
}

/** The newest part of a transcript (what the current Claude Code wrote), bounded: the report runs on an API request. */
function tail(file: string): string {
  let fd: number | undefined;
  try {
    fd = fs.openSync(file, 'r');
    const size = fs.fstatSync(fd).size;
    const length = Math.min(size, TAIL_BYTES);
    const buf = Buffer.alloc(length);
    fs.readSync(fd, buf, 0, length, size - length);
    return buf.toString('utf8');
  } catch {
    return '';
  } finally {
    if (fd !== undefined) fs.closeSync(fd);
  }
}

/** Type names of the lines no rule knows ("<broken>" for a line that is not JSON). */
function unknownTypes(file: string, parser: TranscriptLineParser): string[] {
  const text = tail(file);
  const lines = text.split('\n');
  lines.pop(); // the last piece may be a line Claude Code is still writing
  if (text.length >= TAIL_BYTES) lines.shift(); // and the first one was cut by the tail
  return lines
    .filter((line) => line && parser.parse(line).shape === 'unknown')
    .map((line) => {
      try {
        return String((JSON.parse(line) as { type?: unknown }).type ?? '<no type>');
      } catch {
        return '<broken>';
      }
    });
}

export function checkTranscriptFormat(projectsDir: string, parser = TranscriptLineParser.load()): CompatibilityIssue[] {
  const types = new Set(newestTranscripts(projectsDir).flatMap((f) => unknownTypes(f, parser)));
  if (!types.size) return [];
  return [{ check: 'transcript-format-changed', blocking: false, subject: [...types].slice(0, MAX_TYPES_SHOWN).join(', ') }];
}
