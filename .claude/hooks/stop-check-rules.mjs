// Pure part of the Stop hook (`verify-before-stop.mjs`): did the agent change code in the turn that is
// ending? Only then is "Definition of Done: checks are green" enforced — a question-only turn ends freely.

/** Files whose change can break `npm run check:fast` (generated output excluded). */
const CODE_PATH = /(^|[\\/])(src|web|test|scripts|dashboard|public|\.claude[\\/]hooks)[\\/]|(^|[\\/])(server\.js|AGENTS\.md|CLAUDE\.md|package\.json|tsconfig\.json)$|(^|[\\/])docs[\\/][^\\/]+\.md$/;
const GENERATED = /[\\/](dist|test-output|node_modules)[\\/]/;
const EDIT_TOOLS = new Set(['Edit', 'Write', 'MultiEdit', 'NotebookEdit']);

/** A prompt the person typed (not a tool result, not an injected meta message). */
function isPersonPrompt(entry) {
  if (entry.type !== 'user' || entry.isMeta) return false;
  const content = entry.message?.content;
  if (typeof content === 'string') return !content.startsWith('<local-command');
  return Array.isArray(content) && content.some((block) => block.type === 'text') && !content.some((b) => b.type === 'tool_result');
}

/**
 * @param {string} transcriptJsonl the session transcript (JSON lines)
 * @returns {string[]} code files edited since the last prompt the person typed
 */
export function codeEditedThisTurn(transcriptJsonl) {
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
  const edited = [];
  for (const entry of entries.slice(start + 1)) {
    if (entry.type !== 'assistant' || !Array.isArray(entry.message?.content)) continue;
    for (const block of entry.message.content) {
      if (block.type !== 'tool_use' || !EDIT_TOOLS.has(block.name)) continue;
      const file = String(block.input?.file_path ?? block.input?.notebook_path ?? '');
      if (CODE_PATH.test(file) && !GENERATED.test(file)) edited.push(file);
    }
  }
  return [...new Set(edited)];
}

/** The last lines of the failing check, enough for the agent to see what is red. */
export function failureTail(output, lines = 40) {
  return output.trim().split('\n').slice(-lines).join('\n');
}
