// Which project a folder belongs to: the one whose folder contains it, the DEEPEST when projects are
// nested (C:\work\crm and C:\work\crm\apps\web: a session in ...\apps\web\src is web's, not crm's).
// Keys are Windows-style comparison keys (lower case, "/" separators, no trailing slash).

export function owningProjectKey(folderKey: string, projectKeys: readonly string[]): string | null {
  let best: string | null = null;
  for (const key of projectKeys) {
    const inside = folderKey === key || folderKey.startsWith(`${key}/`);
    if (inside && (!best || key.length > best.length)) best = key;
  }
  return best;
}
