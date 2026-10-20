// Did Claude Code change its transcript format (decision 50)? Counts, in the few newest transcripts, the lines
// whose type the parser does not know (transcript-line-types.json). Only counts and type names, never content.
// A warning for `claude-switch doctor`, never a banner (decision 10/10/2026): the conversation list still works,
// unknown lines are skipped, and resume / fork never depend on them.
import fs from 'node:fs';
import path from 'node:path';
import type { CompatibilityIssue } from '../../../application/ports/claude-compatibility.ts';
import { TranscriptLineParser } from './transcript-line-parser.ts';

const SAMPLE_FILES = 5;
const MAX_TYPES_SHOWN = 5;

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

/** Type names of the lines no rule knows ("<broken>" for a line that is not JSON). */
function unknownTypes(file: string, parser: TranscriptLineParser): string[] {
  let text: string;
  try {
    text = fs.readFileSync(file, 'utf8');
  } catch {
    return [];
  }
  const lines = text.split('\n');
  lines.pop(); // the last piece may be a line Claude Code is still writing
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
