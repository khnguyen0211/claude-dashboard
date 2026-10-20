// Makes a real transcript safe to commit as a fixture: the conversation lines the parser reads keep their
// content (the scenarios' own prompts and Haiku's replies), every other line keeps only its STRUCTURE (type,
// ids, parent links, time, cwd…). Those other lines carry the full API request, the system prompt and the
// context Claude Code attaches (the owner's CLAUDE.md, memory, email): never committed. Paths and e-mail
// addresses left anywhere are replaced too.
const STRUCTURE_KEYS = [
  'type',
  'subtype',
  'uuid',
  'parentUuid',
  'logicalParentUuid',
  'isSidechain',
  'sessionId',
  'timestamp',
  'cwd',
  'gitBranch',
  'version',
  'entrypoint',
  'customTitle',
  'aiTitle',
  'agentName',
  'forkedFrom',
];
/** Lines kept whole: what the parser reads (plans/05 §5.1). */
const CONVERSATION_TYPES = new Set(['user', 'assistant', 'custom-title', 'ai-title', 'last-prompt', 'summary']);
const SAFE_EMAIL = 'noreply@anthropic.com';

const pick = (obj, keys) => Object.fromEntries(keys.filter((k) => k in obj).map((k) => [k, obj[k]]));

function sanitizeLine(o) {
  if (o.type === 'system') return { ...pick(o, STRUCTURE_KEYS), ...(o.subtype === 'compact_boundary' ? pick(o, ['compactMetadata']) : {}) };
  if (!CONVERSATION_TYPES.has(o.type)) return pick(o, STRUCTURE_KEYS);
  const clean = { ...o };
  delete clean.toolUseResult; // tool output as Claude Code stores it (may hold anything the tool printed)
  if (o.type === 'user' && o.isMeta) clean.message = { ...o.message, content: '[meta text removed from the fixture]' };
  if (o.type === 'last-prompt') clean.lastPrompt = String(o.lastPrompt ?? '').slice(0, 200);
  return clean;
}

/** `replacements`: [from, to] pairs of literal text (paths, the user name), applied before e-mails. */
export function sanitizeTranscript(text, replacements) {
  const esc = (s) => JSON.stringify(s).slice(1, -1);
  return text
    .split('\n')
    .map((line) => {
      if (!line) return line;
      let out = JSON.stringify(sanitizeLine(JSON.parse(line)));
      for (const [from, to] of replacements) out = out.split(esc(from)).join(esc(to)).split(from).join(to);
      return out.replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, (m) => (m === SAFE_EMAIL ? m : 'owner@example.com'));
    })
    .join('\n');
}
