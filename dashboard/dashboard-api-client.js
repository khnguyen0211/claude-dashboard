// Shared by the dashboard pages: JSON API calls (401 -> back to the locked home page) and toasts.

/** Error from the server: `status` (HTTP) and `data` (full JSON body) let callers react, e.g. to a 409. */
export class ApiError extends Error {
  constructor(status, data) {
    super(data?.error || `HTTP ${status}`);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

/** GET when `body` is omitted, otherwise POST JSON. Throws ApiError with the server's message. */
export async function api(path, body) {
  const res = await fetch(path, body
    ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
    : undefined);
  if (res.status === 401) {
    location.href = '/'; // session expired/locked -> back to home page
    throw new Error('Phiên đã hết hạn');
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, data);
  return data;
}

/** Short status message at the bottom of the page. */
export function createToast(el) {
  let timer;
  return (msg) => {
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(timer);
    timer = setTimeout(() => el.classList.remove('show'), 3500);
  };
}
