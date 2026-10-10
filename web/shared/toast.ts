// Short status message at the bottom of the page (the page's #toast element).
const SHOW_MS = 3500;

export type Toast = (message: string) => void;

export function createToast(el: HTMLElement): Toast {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return (message) => {
    el.textContent = message;
    el.classList.add('show');
    clearTimeout(timer);
    timer = setTimeout(() => el.classList.remove('show'), SHOW_MS);
  };
}

/** Message of anything thrown (API errors carry the server's Vietnamese text). */
export function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}
