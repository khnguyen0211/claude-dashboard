// The @simplewebauthn/browser UMD bundle the pages load (/vendor/simplewebauthn-browser.js), typed for
// what the pages use: login and step-up assertions, first-time passkey registration.

interface SimpleWebAuthnBrowser {
  startAuthentication(options: { optionsJSON: unknown }): Promise<unknown>;
  startRegistration(options: { optionsJSON: unknown }): Promise<unknown>;
  browserSupportsWebAuthn(): boolean;
}

declare global {
  interface Window {
    readonly SimpleWebAuthnBrowser: SimpleWebAuthnBrowser;
  }
}

export const webauthn = (): SimpleWebAuthnBrowser => window.SimpleWebAuthnBrowser;
