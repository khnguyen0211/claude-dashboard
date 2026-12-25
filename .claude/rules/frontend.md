---
paths:
  - "web/**"
  - "dashboard/**"
  - "public/**"
  - "test/ui/**"
---

# Frontend rules (pages, components, CSS)

Read `docs/design-guidelines.md` before changing what the owner sees, and run its §7 UI/UX checklist before
showing anything (mockup or code) to the owner. The main UI is "Hải đăng" / Lighthouse
(`mockups/admin-refresh-v1/v4/`, decision 73; code `web/admin/`, `web/home/`, `dashboard/`, `public/`), the ONLY UI (decision 79): new UI work follows it. Mockups follow `mockups/CLAUDE.md` (decision 67).

- **Lit, light DOM.** Components extend `LightElement` / `WiredElement` (`web/shared/light-element.ts`),
  render into themselves, host `display: contents`. Templates escape everything: never `unsafeHTML` with
  API data, never HTML built as strings from data.
- **Two languages, English is the default** (decision 74): every text the owner reads is `tr('English', 'Tiếng Việt')`
  (`web/shared/i18n.ts`), in HTML files `{{English|Tiếng Việt}}`, on the server a code with both sentences in `src/i18n/`.
  `ui-languages.test.ts` fails on a Vietnamese text without its English one. Check the layout in both.
- **Render from the API's `state` / `allowedActions` only.** A button = a command registered in
  `web/dashboard/account-commands.ts` naming the policy action it needs; it shows only when allowed.
  Never re-derive a rule from other fields (`connected` exists only for the connect popup's draft).
- **One Store per page** (`web/shared/store.ts`), one typed `ApiClient` method per endpoint
  (`web/shared/api-client.ts`); API shapes come from `src/` with `import type` only.
- **Shared once:** the scene (`web/admin/scene/`), the greeting, WebAuthn typing, formatting (`web/shared/account-format.ts`). Never copy them into a page.
- **Pure decisions in pure modules** (`*-view.ts`, `account-format.ts`, `lighthouse-palette.ts`): no DOM, no
  Lit, unit-tested in Node. Root `tsc` has no DOM types, so a Node test must not import DOM code.
- **The frame never moves and never plays an entrance** (decision 76). Every conditional block (banner, badge, popup,
  error, loading, stale) gets a scenario in `test/ui/` at 4 widths; look at the screenshots after the run.
  Never weaken a rule in `test/ui/support/layout-audit.js`; fix the CSS (prove the rule red first).
- **Loading never blank, never fake:** previous real figures dimmed with "đang cập nhật…"
  (`web/dashboard/last-known-figures.ts`), else faded real shapes (`limit-parts.ts`). No mock numbers.
- **Motion** respects `prefers-reduced-motion` (final state only). UI tests run with reduced motion; check
  real motion by hand on a sandbox when you change it.
- Generated bundles: `dashboard/dist/`, `public/dist/` (never edit, never commit). `npm start` builds once;
  `npm run dev` rebuilds and live-reloads.
