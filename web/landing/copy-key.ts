// The "Copy" key of the install commands (plan 17).
const SAID_MS = 1600;

export function startCopyKey(key: HTMLElement, from: HTMLElement): void {
  key.addEventListener('click', () => {
    navigator.clipboard.writeText(from.textContent?.trim() ?? '').then(
      () => {
        key.classList.add('is-copied');
        setTimeout(() => key.classList.remove('is-copied'), SAID_MS);
      },
      () => getSelection()?.selectAllChildren(from), // the browser refuses: the commands are selected, Ctrl C copies them
    );
  });
}
