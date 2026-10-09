// Names, descriptions and headings of Claude Code's Markdown files (skills, agents, CLAUDE.md…).
// Never their content: the setup map shows what exists, not what it says.
import fs from 'node:fs';

const MAX_DESCRIPTION = 240;
const MAX_FRONTMATTER_CHARS = 8_000;
const MAX_HEADINGS = 12;

export interface Frontmatter {
  readonly name?: string;
  readonly description?: string;
}

export interface InstructionsSummary {
  readonly path: string;
  readonly lines: number;
  /** Top-level "## " section headings. */
  readonly headings: string[];
}

/** `name` / `description` from a Markdown file's YAML frontmatter (single-line values). */
export function readFrontmatter(file: string): Frontmatter {
  let text: string;
  try {
    text = fs.readFileSync(file, 'utf8').slice(0, MAX_FRONTMATTER_CHARS);
  } catch {
    return {};
  }
  const block = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text)?.[1];
  if (block === undefined) return {};
  const field = (key: string): string | undefined => {
    const raw = new RegExp(`^${key}:\\s*(.+)$`, 'm').exec(block)?.[1];
    if (raw === undefined) return undefined;
    const value = raw
      .trim()
      .replace(/^(['"])(.*)\1$/, '$2')
      .replace(/\\"/g, '"');
    return value.length > MAX_DESCRIPTION ? `${value.slice(0, MAX_DESCRIPTION - 1)}…` : value;
  };
  const name = field('name');
  const description = field('description');
  return { ...(name !== undefined ? { name } : {}), ...(description !== undefined ? { description } : {}) };
}

/** Line count + "## " headings of an instructions file (CLAUDE.md, AGENTS.md…), or null when absent. */
export function summarizeInstructionsFile(file: string): InstructionsSummary | null {
  if (!fs.existsSync(file)) return null;
  const text = fs.readFileSync(file, 'utf8');
  const headings = [...text.matchAll(/^##\s+(.+)$/gm)].map((m) => (m[1] ?? '').trim()).slice(0, MAX_HEADINGS);
  return { path: file, lines: text.split(/\r?\n/).length, headings };
}
