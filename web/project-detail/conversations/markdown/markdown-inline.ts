// Inline Markdown of Claude's replies (GitHub-flavored, the subset Claude writes: measured on the owner's 7 009 real
// replies, decision 55): `code`, **strong**, *em* / _em_, ~~del~~, [links](https://…), bare https:// links, \escapes.
// Pure: text in, a tree of plain data out (the page renders it with Lit, which escapes everything: never HTML from data).
// Anything that does not close stays literal text, as GitHub shows it. Links only to http(s) / mailto.

export type Inline =
  | { readonly kind: 'text'; readonly text: string }
  | { readonly kind: 'code'; readonly text: string }
  | { readonly kind: 'strong' | 'em' | 'del'; readonly children: readonly Inline[] }
  | { readonly kind: 'link'; readonly href: string; readonly children: readonly Inline[] };

const SAFE_HREF = /^(https?:\/\/|mailto:)/i;
const ESCAPABLE = /[\\`*_{}[\]()#+\-.!|~<>]/;
const BARE_URL = /^https?:\/\/[^\s<>"'`]+/i;
const WORD = /[\p{L}\p{N}]/u;

/** Index of the closing `marker` for an emphasis opened at `from` (not after a space, not escaped); -1 when none. */
function closing(text: string, marker: string, from: number): number {
  for (let i = text.indexOf(marker, from); i !== -1; i = text.indexOf(marker, i + 1)) {
    if (i === from || /\s/.test(text[i - 1] ?? '') || text[i - 1] === '\\') continue;
    if (marker.length === 1 && text[i + 1] === marker) continue; // part of a longer run (** inside *…*)
    if (marker === '_' && WORD.test(text[i + 1] ?? '')) continue; // snake_case_word is not emphasis
    // "***" closing "**…*…***": the strong closes at the END of the run (the first star closes the inner em)
    const run = /^[*_~]+/.exec(text.slice(i))?.[0].length ?? marker.length;
    return marker.length === 2 && run > 2 && text[i] === marker[0] ? i + run - 2 : i;
  }
  return -1;
}

/** The `[label](href)` at `at`, or null. */
function link(text: string, at: number): { label: string; href: string; end: number } | null {
  let depth = 0;
  for (let i = at; i < text.length; i++) {
    if (text[i] === '\\') i++;
    else if (text[i] === '[') depth++;
    else if (text[i] === ']' && --depth === 0) {
      const m = /^\(\s*<?([^\s()<>]+)>?(?:\s+"[^"]*")?\s*\)/.exec(text.slice(i + 1));
      return m ? { label: text.slice(at + 1, i), href: m[1] as string, end: i + 1 + m[0].length } : null;
    }
  }
  return null;
}

export function parseInline(text: string): Inline[] {
  const out: Inline[] = [];
  let plain = '';
  const flush = () => {
    if (plain) out.push({ kind: 'text', text: plain });
    plain = '';
  };
  const push = (node: Inline) => {
    flush();
    out.push(node);
  };
  for (let i = 0; i < text.length;) {
    const ch = text[i] as string;
    const rest = text.slice(i);
    if (ch === '\\' && ESCAPABLE.test(text[i + 1] ?? '')) {
      plain += text[i + 1];
      i += 2;
      continue;
    }
    if (ch === '`') {
      const run = /^`+/.exec(rest)?.[0] ?? '`';
      const end = text.indexOf(run, i + run.length);
      if (end !== -1) {
        const code = text.slice(i + run.length, end);
        push({ kind: 'code', text: /^ .* $/.test(code) ? code.slice(1, -1) : code });
        i = end + run.length;
        continue;
      }
      plain += run; // no closing run: literal backticks
      i += run.length;
      continue;
    }
    const strong = rest.startsWith('**') ? '**' : rest.startsWith('__') && !WORD.test(text[i - 1] ?? '') ? '__' : null;
    const marker = strong ?? (rest.startsWith('~~') ? '~~' : ch === '*' || (ch === '_' && !WORD.test(text[i - 1] ?? '')) ? ch : null);
    if (marker && !/\s/.test(text[i + marker.length] ?? ' ')) {
      const end = closing(text, marker, i + marker.length);
      if (end !== -1) {
        const kind = marker === '~~' ? 'del' : marker.length === 2 ? 'strong' : 'em';
        push({ kind, children: parseInline(text.slice(i + marker.length, end)) });
        i = end + marker.length;
        continue;
      }
    }
    if (ch === '[') {
      const l = link(text, i);
      if (l && SAFE_HREF.test(l.href)) {
        push({ kind: 'link', href: l.href, children: parseInline(l.label) });
        i = l.end;
        continue;
      }
    }
    const url = (ch === 'h' || ch === 'H') && !WORD.test(text[i - 1] ?? '') ? BARE_URL.exec(rest)?.[0] : undefined;
    if (url) {
      const href = url.replace(/[.,;:!?)\]]+$/, ''); // sentence punctuation after a link is not part of it
      push({ kind: 'link', href, children: [{ kind: 'text', text: href }] });
      i += href.length;
      continue;
    }
    plain += ch;
    i++;
  }
  flush();
  return out;
}
