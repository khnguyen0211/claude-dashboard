// The folder "Open Claude" / "Resume a session" used last in this browser. Kept under the name the Accounts page's old
// "Working folder" field had, so what the owner typed there is still offered.
const KEY = 'cwd';

export const lastFolder = {
  load(): string {
    try {
      const value: unknown = JSON.parse(localStorage.getItem(KEY) ?? '""');
      return typeof value === 'string' ? value : '';
    } catch {
      return '';
    }
  },
  save(path: string): void {
    try {
      localStorage.setItem(KEY, JSON.stringify(path));
    } catch {
      // storage refused: asked again next time
    }
  },
};
