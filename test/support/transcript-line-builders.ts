// Transcript lines shaped exactly like the ones real Claude Code 2.1.304 writes (keys copied from
// test/fixtures/claude-code/2.1.304), for the shapes no script can make Claude Code write: a /rewind (it needs the
// keyboard) and parallel tool calls of a known layout. Ids are short readable names; the parser does not check them.
const BASE = { isSidechain: false, cwd: 'C:\\fixture\\project', sessionId: 'f0000000-0000-4000-8000-000000000001', version: '2.1.304' };
const at = (n: number) => `2026-10-21T10:${String(n % 60).padStart(2, '0')}:00.000Z`;
let clock = 0;

/** What the owner typed. */
export const promptLine = (uuid: string, parentUuid: string | null, text: string) =>
  JSON.stringify({
    ...BASE,
    parentUuid,
    type: 'user',
    message: { role: 'user', content: text },
    uuid,
    timestamp: at(clock++),
    origin: { kind: 'human' },
    promptSource: 'typed',
    entrypoint: 'cli',
  });

/** One content block of Claude's message `id`: text, or a tool call. */
export const assistantLine = (uuid: string, parentUuid: string, id: string, block: { text: string } | { tool: string }) =>
  JSON.stringify({
    ...BASE,
    parentUuid,
    type: 'assistant',
    message: {
      id,
      model: 'claude-haiku-5-5',
      role: 'assistant',
      content: ['text' in block ? { type: 'text', text: block.text } : { type: 'tool_use', id: `t-${uuid}`, name: block.tool, input: {} }],
      usage: { input_tokens: 1, output_tokens: 1 },
    },
    requestId: `r-${id}`,
    uuid,
    timestamp: at(clock++),
  });

/** A tool's result (may be megabytes in real transcripts; never shown). */
export const toolResultLine = (uuid: string, parentUuid: string, secret = 'SECRET-OUTPUT') =>
  JSON.stringify({
    ...BASE,
    parentUuid,
    type: 'user',
    message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: 't', content: secret }] },
    toolUseResult: { stdout: secret },
    uuid,
    timestamp: at(clock++),
  });

/** The text lines of a file. */
export const jsonl = (...lines: string[]) => `${lines.join('\n')}\n`;
