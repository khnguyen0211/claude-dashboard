// Reads the complete lines of an append-only transcript from a byte offset, so a growing file is only read
// where it grew (transcripts reach 54 MB). Lines are split on the byte 0x0A, which never occurs inside a
// multi-byte UTF-8 character, so a chunk boundary can never cut a character in two. A trailing piece without
// its newline is a line Claude Code is still writing: it is left for the next read (endByte stops before it).
// Big files yield to the event loop every few MB so the server keeps answering other requests.
import fs from 'node:fs';

const CHUNK_BYTES = 256 * 1024;
const YIELD_EVERY_BYTES = 2 * 1024 * 1024;
const NEWLINE = 0x0a;

/**
 * Calls `visit` for each complete line from byte `from` on, with the byte it starts at and its length in bytes (without
 * the newline); resolves with the byte right after the last newline. `tail` gets the piece after it, if any.
 */
export async function readCompleteLines(
  file: string,
  from: number,
  visit: (line: string, offset: number, bytes: number) => void,
  tail: (piece: string) => void = () => {},
): Promise<number> {
  const stream = fs.createReadStream(file, { start: from, highWaterMark: CHUNK_BYTES });
  let pending: Buffer = Buffer.alloc(0);
  let consumed = from; // bytes before `pending`
  let sinceYield = 0;
  for await (const chunk of stream as AsyncIterable<Buffer>) {
    const data = pending.length ? Buffer.concat([pending, chunk]) : chunk;
    let start = 0;
    for (let nl = data.indexOf(NEWLINE, start); nl !== -1; nl = data.indexOf(NEWLINE, start)) {
      if (nl > start) visit(data.toString('utf8', start, nl), consumed + start, nl - start);
      start = nl + 1;
    }
    consumed += start;
    pending = data.subarray(start);
    sinceYield += chunk.length;
    if (sinceYield >= YIELD_EVERY_BYTES) {
      sinceYield = 0;
      await new Promise((resolve) => setImmediate(resolve));
    }
  }
  if (pending.length) tail(pending.toString('utf8'));
  return consumed;
}
