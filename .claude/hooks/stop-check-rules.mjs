// Pure part of the Stop hook (`verify-before-stop.mjs`): could the turn that is ending have changed code? A question-only turn
// (nothing but reading) ends freely, even while the owner is in the middle of an edit of their own.

const EDIT_TOOLS = new Set(['Edit', 'Write', 'MultiEdit', 'NotebookEdit']);
/** They can write anything: whether they did is asked of the files. */
const SHELLS = new Set(['Bash', 'PowerShell']);

/** A prompt the person typed (not a tool result, not an injected meta message). */
function isPersonPrompt(entry) {
  if (entry.type !== 'user' || entry.isMeta) return false;
  const content = entry.message?.content;
  if (typeof content === 'string') return !content.startsWith('<local-command');
  return Array.isArray(content) && content.some((block) => block.type === 'text') && !content.some((b) => b.type === 'tool_result');
}

/**
 * @param {string} transcriptJsonl the session transcript (JSON lines)
 * @returns {boolean} an editor tool or a shell was used since the last prompt the person typed
 */
export function mayHaveChangedCode(transcriptJsonl) {
  const entries = transcriptJsonl
    .split('\n')
    .filter(Boolean)
    .map((line) => {
      try {
        return JSON.parse(line);
      } catch {
        return {};
      }
    });
  let start = entries.length - 1;
  while (start >= 0 && !isPersonPrompt(entries[start])) start--;
  return entries.slice(start + 1).some(
    (e) => e.type === 'assistant' && Array.isArray(e.message?.content) && e.message.content.some((b) => b.type === 'tool_use' && (EDIT_TOOLS.has(b.name) || SHELLS.has(b.name))),
  );
}

/** The last lines of the failing check, enough for the agent to see what is red. */
export function failureTail(output, lines = 60) {
  return output.trim().split('\n').slice(-lines).join('\n');
}
