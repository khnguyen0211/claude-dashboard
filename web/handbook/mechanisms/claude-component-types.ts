// Shapes of the component knowledge in claude-component-mechanisms.ts.
export type MechanismKey = 'always' | 'onDemand' | 'isolated' | 'enforced' | 'external' | 'package' | 'state';
export type StageKey = 'start' | 'prompt' | 'tool' | 'after' | 'compact';
export type ComponentKey =
  'claudeMd' | 'rules' | 'autoMemory' | 'outputStyle' | 'skills' | 'agents' | 'hooks' | 'permissions' | 'mcp' | 'plugins' | 'account';

export interface Mechanism {
  readonly label: string;
  readonly short: string;
  readonly hint: string;
}

export interface ClaudeComponent {
  readonly name: string;
  readonly mechanism: MechanismKey;
  readonly strength: string;
  readonly what: string;
  readonly trigger: string;
  readonly context: string;
  readonly conflict: string;
  readonly verify: string;
  readonly docs: string;
  /** What it does at each moment of a session (missing = nothing). */
  readonly stages: Partial<Record<StageKey, string>>;
}
