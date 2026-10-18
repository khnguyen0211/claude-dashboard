// Layer rules of plan 02 §3.1 (Ports & Adapters), checked by `npm run check`.
//   web             browser code (Lit + TS, bundled): server types only, type-only
//   domain          pure: imports only domain, no Node built-ins
//   application     domain + application (use cases depend on ports, never on adapters)
//   infrastructure  the only layer that touches fs / child_process / os
//   interfaces      HTTP + CLI: application/domain, adapters only through the composition root
const IO_MODULES = '^(node:)?(fs|fs/promises|child_process|os|sqlite)$';

module.exports = {
  forbidden: [
    { name: 'no-circular', severity: 'error', from: {}, to: { circular: true } },
    { name: 'domain-is-pure', severity: 'error', from: { path: '^src/domain/' }, to: { pathNot: '^src/domain/' } },
    { name: 'application-only-domain', severity: 'error', from: { path: '^src/application/' }, to: { path: '^src/(infrastructure|interfaces)/' } },
    { name: 'application-no-io', severity: 'error', from: { path: '^src/(application|domain)/' }, to: { dependencyTypes: ['core'], path: IO_MODULES } },
    { name: 'interfaces-no-adapters', severity: 'error', from: { path: '^src/interfaces/' }, to: { path: '^src/infrastructure/' } },
    { name: 'io-only-in-infrastructure', severity: 'error', from: { path: '^src/', pathNot: '^src/(infrastructure|composition-root)' }, to: { dependencyTypes: ['core'], path: IO_MODULES } },
    // Browser code never runs server code; web/ may import API shapes from src/ type-only (erased by esbuild)
    { name: 'pages-not-server', severity: 'error', from: { path: '^(dashboard|public)/' }, to: { path: '^(src|lib|server)' } },
    { name: 'web-only-server-types', severity: 'error', from: { path: '^web/' }, to: { path: '^(src|lib|server)', dependencyTypesNot: ['type-only'] } },
    { name: 'web-types-not-adapters', severity: 'error', from: { path: '^web/' }, to: { path: '^src/(infrastructure|interfaces|composition)' } },
    { name: 'no-test-code-in-app', severity: 'error', from: { pathNot: '^test/' }, to: { path: '^test/' } },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    exclude: { path: '^(node_modules|dashboard/dist|public/dist)' },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: 'tsconfig.json' },
    enhancedResolveOptions: { extensions: ['.ts', '.js', '.mjs'] },
  },
};
