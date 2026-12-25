// Windows Hello in UI tests: no real passkey, the page and the test server behave as if the owner answered.
/** Windows Hello of the test: the browser's passkey call is answered here, the server's session opens when it is verified. */
export async function fakeHello(page, app, { answer = 'ok', setup = false } = {}) {
  await page.route('**/api/auth/status', (r) => r.fulfill({ json: { registered: !setup, authenticated: app.auth.authenticated } }));
  await page.route('**/api/auth/login/options', (r) => r.fulfill({ json: { challenge: 'x' } }));
  await page.route('**/api/auth/login/verify', (r) => ((app.auth.authenticated = true), r.fulfill({ json: { ok: true } })));
  await page.addInitScript((how) => {
    PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable = async () => true;
    Object.defineProperty(window, 'SimpleWebAuthnBrowser', {
      set: () => {},
      get: () => ({
        browserSupportsWebAuthn: () => true,
        startAuthentication: () => new Promise((ok, no) => (window.answerHello = () => (how === 'ok' ? ok({}) : no(Object.assign(new Error('no'), { name: 'NotAllowedError' }))))),
      }),
    });
  }, answer);
}
