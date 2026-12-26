// ESLint (flat config). Correctness rules only: formatting belongs to Prettier (new TS code).
import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['node_modules/', 'dashboard/dist/', 'public/dist/', 'landing/dist/', '.tmp-real-claude/', 'coverage/', 'test-output/', 'plans/', 'mockups/', 'handoffs/', 'learning/'] },
  {
    files: ['**/*.{js,mjs,ts}'],
    extends: [js.configs.recommended],
    languageOptions: { ecmaVersion: 2024, sourceType: 'module' },
    rules: {
      'no-unused-vars': ['error', { argsIgnorePattern: '^_', caughtErrors: 'none' }],
      'no-empty': ['error', { allowEmptyCatch: true }],
      eqeqeq: ['error', 'always'],
      'prefer-const': 'error',
    },
  },
  // Server, CLI, tests: Node
  { files: ['server.js', 'src/**', 'scripts/**', 'test/**', '.claude/hooks/**', '*.config.js'], languageOptions: { globals: globals.node } },
  // UI tests: Node, plus code that runs inside the browser page (page.evaluate)
  { files: ['test/ui/**'], languageOptions: { globals: { ...globals.node, ...globals.browser } } },
  // Pages: browser
  { files: ['dashboard/**', 'public/**', 'web/**'], languageOptions: { globals: { ...globals.browser, SimpleWebAuthnBrowser: 'readonly' } } },
  // Skills handed to other projects: browser starters, Node checkers
  { files: ['.claude/skills/**'], languageOptions: { globals: { ...globals.browser, ...globals.node } } },
  // TypeScript: only erasable syntax (Node strips types), type-only imports marked as such
  {
    files: ['**/*.ts'],
    extends: [tseslint.configs.recommended],
    rules: {
      'no-unused-vars': 'off',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', caughtErrors: 'none' }],
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/parameter-properties': 'error',
      'no-restricted-syntax': ['error', { selector: 'TSEnumDeclaration', message: 'Use a union of string literals (erasable syntax only).' }],
    },
  },
);
