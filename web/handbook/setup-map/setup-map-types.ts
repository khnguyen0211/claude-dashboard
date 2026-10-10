// JSON of GET /api/handbook/setup-map as the handbook reads it. The server builds it from Claude Code's
// files (src/infrastructure/claude-code/setup-map/, an adapter the browser may not import); its exact
// shape is pinned by test/fixtures/setup-map.golden.json.

export interface NamedItem {
  readonly name: string;
  readonly description?: string;
}

export interface RuleItem {
  readonly name: string;
  /** Has `paths:` frontmatter (loaded only for matching files). */
  readonly pathScoped: boolean;
}

export interface InstructionsFile {
  readonly path: string;
  readonly lines: number;
  readonly headings: readonly string[];
}

export interface SettingsFile {
  readonly path: string;
  readonly invalid?: true;
  readonly keys: readonly string[];
  readonly hooks: ReadonlyArray<{ readonly event: string; readonly count: number }>;
  readonly permissions: { readonly allow: number; readonly deny: number; readonly ask: number } | null;
  readonly model?: string | null;
  readonly autoMemoryDirectory?: string | null;
}

/** What a scope folder (~/.claude or <project>/.claude) holds. */
export interface ScopeSnapshot {
  readonly claudeDir: string;
  readonly skills: readonly NamedItem[];
  readonly ignoredSkillDirs: readonly string[];
  readonly agents: readonly NamedItem[];
  readonly commands: readonly NamedItem[];
  readonly outputStyles: readonly NamedItem[];
  readonly rules: readonly RuleItem[];
  readonly settings: SettingsFile | null;
  readonly settingsLocal: SettingsFile | null;
}

export interface SetupMapAccount {
  readonly id: string;
  readonly isActive: boolean;
  readonly configDir: string;
  readonly vaultDir: string | null;
  readonly stateFile: string;
  readonly email: string | null;
  readonly displayName: string | null;
  readonly subscriptionType: string | null;
  readonly rateLimitTier: string | null;
  readonly connected: boolean;
  readonly mcpServers: readonly string[];
}

export interface GlobalScope extends ScopeSnapshot {
  readonly claudeMd: InstructionsFile | null;
  readonly syncedSkills: readonly NamedItem[];
  readonly plugins: ReadonlyArray<{ readonly name: string; readonly version?: string; readonly scope?: string }>;
  readonly hookScripts: readonly string[];
}

export interface ProjectMemoryFacts {
  readonly root: string;
  readonly shared: boolean;
  readonly sharedDir: string;
  readonly sharedFiles: number;
  readonly accounts: ReadonlyArray<{ readonly id: string; readonly email: string | null; readonly files: number }>;
}

export interface SetupMapProject extends ScopeSnapshot {
  readonly dir: string;
  readonly name: string;
  readonly hasOwnConfig: boolean;
  readonly claudeMd: InstructionsFile | null;
  readonly claudeLocalMd: InstructionsFile | null;
  readonly agentsMd: InstructionsFile | null;
  readonly mcpServers: readonly string[];
  readonly ancestorInstructions: readonly string[];
  readonly accounts: ReadonlyArray<{ readonly id: string; readonly trusted: boolean; readonly mcpServers: readonly string[] }>;
  readonly memory: ProjectMemoryFacts | null;
}

export interface SetupMap {
  readonly scannedAt: string;
  readonly accounts: readonly SetupMapAccount[];
  readonly global: GlobalScope;
  readonly projects: readonly SetupMapProject[];
  readonly globalOnlyProjects: readonly string[];
}
