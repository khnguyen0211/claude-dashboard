// Entry of a project's page (/manage/projects/detail/?id=, plans 11, 18): the frame every managed page has, around the project's
// own content (web/project-detail/). One app, one refresh: each thing is asked for once. Nothing here runs `/usage`: the figures
// are the last known ones.
import { wireProjectDetail } from '../project-detail/wire-project-detail.ts';
import { loadKnownFigures } from './admin-data.ts';
import { wireKeys } from './admin-keys.ts';
import { createPageFrame } from './page-frame.ts';

const REFRESH_MS = 60_000;

const frame = createPageFrame({
  page: 'projects',
  settled: () => {
    void frame.projectsData.loadProjects();
    detail.launched();
  },
});
const detail = wireProjectDetail(frame);
wireKeys();

const isBusy = () => frame.isAsking() || detail.isAsking();
const load = () => {
  void loadKnownFigures(frame.api, frame.accounts, frame.projectsData);
  void frame.projectsData.loadProjects();
};
// Back from the editor or the terminal window: files and conversations may have changed too
window.addEventListener('focus', () => {
  if (isBusy()) return;
  load();
  detail.refresh();
});
setInterval(() => document.visibilityState === 'visible' && !isBusy() && load(), REFRESH_MS);
detail.start();
load();
void frame.projectsData.loadSettings();
