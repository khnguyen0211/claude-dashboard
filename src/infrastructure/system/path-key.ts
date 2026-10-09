// Comparing paths the way Windows does: case-insensitive, either separator, no trailing slash.
import path from 'node:path';

export const pathKey = (p: string): string => path.resolve(p).replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase();
