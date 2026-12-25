// The sensitive actions that need a fresh Windows Hello assertion, and how one is bound to a target:
// "<action>:<id>". One list for the use cases that verify it and the HTTP route that issues options,
// so a new sensitive action is registered here once (README "a new sensitive action").
export const STEP_UP_ACTIONS = ['delete', 'memory-enable', 'memory-disable', 'add-passkey'] as const;

export type StepUpAction = (typeof STEP_UP_ACTIONS)[number];

/** add-passkey has no target: it uses this fixed id. */
export const OWNER_STEP_UP_ID = 'owner';

const STEP_UP_ID = /^[a-z0-9-]{1,64}$/;

export function isStepUpAction(action: string): action is StepUpAction {
  return (STEP_UP_ACTIONS as readonly string[]).includes(action);
}

export function isStepUpTargetId(id: string): boolean {
  return STEP_UP_ID.test(id);
}

export function stepUpPurpose(action: StepUpAction, id: string): string {
  return `${action}:${id}`;
}
