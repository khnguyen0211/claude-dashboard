// A fresh Windows Hello assertion made for exactly one sensitive action on one target
// ("delete:<accountId>", "memory-enable:<projectId>"…). Use cases that need it ask for it
// themselves, so the rule cannot be forgotten by a new entry point (HTTP, CLI…).

export interface StepUpVerifier {
  /** Throws (STEP_UP_REQUIRED, PASSKEY_ASSERTION_INVALID…) unless `assertion` is valid for `purpose`. */
  verify(assertion: unknown, purpose: string): Promise<void>;
}
