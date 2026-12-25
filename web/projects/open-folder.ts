// "Open Claude" and "Resume a session" (overview, home page, Accounts): the popup asks for the folder and the account, then the
// terminal opens there. The same popup as opening a project, with the folder on top.
import type { ApiClient } from '../shared/api-client.ts';
import { tr } from '../shared/i18n.ts';
import { splitFolder } from '../shared/project-format.ts';
import type { Toast } from '../shared/toast.ts';
import type { LaunchDialog } from './components/launch-dialog.ts';
import { lastFolder } from './last-folder.ts';

export interface OpenFolderWiring {
  readonly api: ApiClient;
  readonly dialog: Pick<LaunchDialog, 'pickFolder'>;
  readonly toast: Toast;
  /** After a terminal opened (the project's last activity may have changed). */
  readonly opened: () => void;
}

export const wireOpenFolder =
  ({ api, dialog, toast, opened }: OpenFolderWiring) =>
  async (mode: 'new' | 'choose'): Promise<void> => {
    const answer = await dialog.pickFolder(mode);
    if (!answer) return;
    const r = await api.openFolder({ ...answer, mode });
    lastFolder.save(r.cwd);
    const { name } = splitFolder(r.cwd);
    toast(tr(`Opened Claude in ${name} · ${r.accountEmail}`, `Đã mở Claude tại ${name} · ${r.accountEmail}`));
    opened();
  };
