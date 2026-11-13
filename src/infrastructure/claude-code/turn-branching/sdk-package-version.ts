// Where the Claude Agent SDK is installed and which version, WITHOUT importing it (only the worker imports the SDK,
// plans/09 §3.2): the package's main module is resolved, its package.json read. null = not installed / unreadable.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const AGENT_SDK_PACKAGE = '@anthropic-ai/claude-agent-sdk';

export function agentSdkVersion(): string | null {
  try {
    const main = fileURLToPath(import.meta.resolve(AGENT_SDK_PACKAGE));
    return (JSON.parse(fs.readFileSync(path.join(path.dirname(main), 'package.json'), 'utf8')) as { version?: string }).version ?? null;
  } catch {
    return null;
  }
}
