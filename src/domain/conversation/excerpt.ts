// A short, one-line piece of a prompt, the only conversation text the dashboard stores (decision 47):
// whitespace collapsed, control characters removed, cut by characters (never inside a surrogate pair).

/** Characters kept of the first and last prompt (decision 47). */
export const PROMPT_EXCERPT_CHARS = 300;

/** C0 / C1 control characters (terminal colour codes…); whitespace is collapsed before this check. */
const isControl = (char: string) => {
  const code = char.codePointAt(0) ?? 0;
  return code < 0x20 || (code >= 0x7f && code <= 0x9f);
};

/** Up to `max` characters (code points) of `text` on one line, "…" when cut; null when nothing is left. */
export function excerpt(text: string, max: number = PROMPT_EXCERPT_CHARS): string | null {
  const chars = [...text.replace(/\s+/g, ' ')].filter((c) => !isControl(c));
  const flat = chars.join('').replace(/ +/g, ' ').trim();
  if (!flat) return null;
  const kept = [...flat];
  return kept.length <= max ? flat : `${kept.slice(0, max - 1).join('')}…`;
}
