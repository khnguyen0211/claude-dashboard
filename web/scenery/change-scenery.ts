// Saving the choice of the scenery key: on screen at once, then on the server (POST /api/settings); a refused save puts the previous one
// back; the other open tabs follow (plan 13).
import type { ApiClient } from '../shared/api-client.ts';
import { announceAppearance } from '../shared/appearance.ts';
import { tr } from '../shared/i18n.ts';
import { errorMessage, type Toast } from '../shared/toast.ts';
import { applyScenery, currentSceneryChoice } from './current.ts';
import type { SceneryChoice } from './registry.ts';

export async function changeScenery(api: ApiClient, toast: Toast, scenery: SceneryChoice): Promise<void> {
  const previous = currentSceneryChoice();
  applyScenery(scenery);
  try {
    await api.updateSettings({ scenery });
  } catch (err) {
    applyScenery(previous);
    toast(tr(`Could not save the scenery: ${errorMessage(err)}`, `Không lưu được cảnh: ${errorMessage(err)}`));
    return;
  }
  announceAppearance({ scenery });
}
