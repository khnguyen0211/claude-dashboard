// Escapes untrusted text before it goes into an HTML string. Only the string renderers of the handbook
// (Markdown, setup map) build HTML by hand; Lit templates escape on their own.
const ENTITIES: Readonly<Record<string, string>> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export const esc = (value: unknown): string => String(value ?? '').replace(/[&<>"']/g, (c) => ENTITIES[c] ?? c);
