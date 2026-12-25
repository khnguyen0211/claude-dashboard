// Wiring of "⑂ Rẽ nhánh từ đây" on the project page (plans/09 §4.6), kept out of main.ts (size): a turn chosen in the
// pane -> the popup asks -> the branch opens in a terminal -> a toast says what opened and with which account.
import type { ApiClient } from '../shared/api-client.ts';
import type { ProjectView, TurnView } from '../shared/api-types.ts';
import { launchedMessage } from '../shared/project-format.ts';
import { errorMessage } from '../shared/toast.ts';
import type { TurnBranchDialog } from './conversations/components/turn-branch-dialog.ts';
import type { ConversationsData } from './conversations/conversations-data.ts';
import { TurnBranchData } from './conversations/turn-branch-data.ts';
import type { DetailStore } from './detail-store.ts';
import { tr } from '../shared/i18n.ts';

export interface TurnBranchWiring {
  readonly api: ApiClient;
  readonly store: DetailStore;
  readonly conversations: ConversationsData;
  readonly dialog: TurnBranchDialog;
  readonly project: () => ProjectView | undefined;
  readonly toast: (text: string) => void;
  /** After a launch (the project's "Lần cuối" changed). */
  readonly launched: () => void;
}

/** Wires the popup; returns what the pane calls when the owner picks a turn. */
export function wireTurnBranch(w: TurnBranchWiring): (sessionId: string, t: TurnView) => void {
  const branches = new TurnBranchData(w.api, w.store, w.conversations);
  w.dialog.init({
    store: w.store,
    dismiss: () => branches.dismiss(),
    confirm: (q) =>
      void branches
        .confirm(q)
        .then((r) => {
          const p = w.project();
          if (p) w.toast(launchedMessage(p, r));
        })
        .catch((err: unknown) => w.toast(tr(`Could not branch: ${errorMessage(err)}`, `Không rẽ nhánh được: ${errorMessage(err)}`)))
        .finally(w.launched),
  });
  return (sessionId, t) => branches.ask(sessionId, t);
}
