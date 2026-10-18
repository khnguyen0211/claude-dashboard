// PreToolUse hook (registered in `.claude/settings.json`): reads the tool call from stdin and applies the
// deterministic rules in `agent-guard-rules.mjs`. Hooks run even in bypassPermissions mode, so a rule here
// holds whatever the agent read or forgot. Fails open (allows) on unreadable input: a broken hook must not
// block every tool call; `test/unit/project/agent-hooks.test.ts` keeps it working.
import { decide } from './agent-guard-rules.mjs';

let raw = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (chunk) => (raw += chunk));
process.stdin.on('end', () => {
  let event;
  try {
    event = JSON.parse(raw);
  } catch {
    process.exit(0);
  }
  const { decision, reason } = decide(event, process.env);
  if (decision === 'allow') process.exit(0);
  process.stdout.write(
    JSON.stringify({
      hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: decision, permissionDecisionReason: reason },
    }),
  );
  process.exit(0);
});
