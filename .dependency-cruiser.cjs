// Layer rules of plan 02 §3.1 (Ports & Adapters), checked by `npm run check`.
//   web             browser code (Lit + TS, bundled): server types only, type-only
//   domain          pure: imports only domain, no Node built-ins
//   application     domain + application (use cases depend on ports, never on adapters)
//   infrastructure  the only layer that touches fs / child_process / os
//   interfaces      HTTP + CLI: application/domain, adapters only through the composition root
const IO_MODULES = '^(node:)?(fs|fs/promises|child_process|os|sqlite)$';

/** Each folder of web/ and the ones it may use. */
const WEB_LAYERS = [
  ['shared', []],
  ['scenery', ['shared']],
  ['scene', ['shared', 'scenery']],
  ['accounts', ['shared']],
  ['projects', ['shared']],
  ['launching', ['shared', 'projects']],
  ['project', ['shared', 'projects', 'launching']],
  ['manage', ['shared', 'scenery', 'scene', 'accounts', 'projects', 'launching', 'project']],
  ['home', ['shared', 'scenery', 'scene', 'accounts', 'projects', 'launching', 'project', 'manage']],
  ['landing', ['shared', 'scenery', 'scene', 'manage']],
];

module.exports = {
  forbidden: [
    { name: 'no-circular', severity: 'error', from: {}, to: { circular: true } },
    { name: 'domain-is-pure', severity: 'error', from: { path: '^src/domain/' }, to: { pathNot: '^src/domain/' } },
    { name: 'application-only-domain', severity: 'error', from: { path: '^src/application/' }, to: { path: '^src/(infrastructure|interfaces)/' } },
    { name: 'application-no-io', severity: 'error', from: { path: '^src/(application|domain)/' }, to: { dependencyTypes: ['core'], path: IO_MODULES } },
    { name: 'interfaces-no-adapters', severity: 'error', from: { path: '^src/interfaces/' }, to: { path: '^src/infrastructure/' } },
    // The SDK runs in a process of its own (plans/09 §3.2): nothing else may load it
    { name: 'agent-sdk-only-in-worker', severity: 'error', from: { pathNot: '^src/infrastructure/claude-code/turn-branching/sdk-turn-branch-worker' }, to: { path: 'claude-agent-sdk' } },
    { name: 'infrastructure-not-interfaces', severity: 'error', from: { path: '^src/infrastructure/' }, to: { path: '^src/(interfaces|composition)' } },
    { name: 'io-only-in-infrastructure', severity: 'error', from: { path: '^src/', pathNot: '^src/(infrastructure|composition-root)' }, to: { dependencyTypes: ['core'], path: IO_MODULES } },
    // Browser code never runs server code; web/ may import API shapes from src/ type-only (erased by esbuild)
    { name: 'pages-not-server', severity: 'error', from: { path: '^(dashboard|public)/' }, to: { path: '^(src|lib|server)' } },
    { name: 'web-only-server-types', severity: 'error', from: { path: '^web/' }, to: { path: '^(src|lib|server)', dependencyTypesNot: ['type-only'] } },
    { name: 'web-types-not-adapters', severity: 'error', from: { path: '^web/' }, to: { path: '^src/(infrastructure|interfaces|composition)' } },
    // Folders of web/, from the ground up: shared < scenery < scene < accounts, projects < launching < project < manage < home, landing
    ...WEB_LAYERS.map(([folder, below]) => ({ name: `web-${folder}-looks-down`, severity: 'error', from: { path: `^web/${folder}/` }, to: { path: '^web/', pathNot: `^web/(${[folder, ...below].join('|')})/` } })),
    // A scenery pack is only data (plan 13): the contract, dates, texts, another pack to build on. Never the page, the scene or the engine
    { name: 'scenery-packs-are-data', severity: 'error', from: { path: '^web/scenery/packs/' }, to: { pathNot: '^web/(scenery/(packs/|scenery\\.ts|dates\\.ts)|shared/i18n\\.ts)' } },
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
