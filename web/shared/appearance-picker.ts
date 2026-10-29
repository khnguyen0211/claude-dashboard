// The appearance choice (plan 08), ONE template and ONE way to apply it, used by the "Giao diện" popup of every page
// (web/shared/appearance-menu.ts, decision 63): two radio groups — Giao diện (Bầu trời / Bàn điều khiển) and Màu
// (Theo máy / Sáng / Tối). A colour mode applies at once; another UI is saved, the page fades out and reloads (each UI
// loads only its own stylesheets). Saved on the server (POST /api/settings), so every browser and page follows; the other
// open tabs follow at once.
import { html, type TemplateResult } from 'lit';
import type { ApiClient } from './api-client.ts';
import { announceAppearance, applyMode, currentMode, currentUi } from './appearance.ts';
import { COLOR_MODES, UI_THEMES, uiName, type ColorMode, type UiTheme } from './appearance-modes.ts';
import { errorMessage, type Toast } from './toast.ts';

const LEAVE_MS = 200;

export interface AppearancePickerOptions {
  /** Locked home page: the choices show but cannot be changed. */
  readonly disabled?: boolean;
  readonly onUi: (ui: UiTheme) => void;
  readonly onMode: (mode: ColorMode) => void;
}

export function appearancePicker({ disabled = false, onUi, onMode }: AppearancePickerOptions): TemplateResult {
  const ui = currentUi();
  const mode = currentMode();
  return html`<div class="ap">
    <div class="ap-label" id="ap-ui-title">Giao diện</div>
    <div class="ap-uis" role="radiogroup" aria-labelledby="ap-ui-title">
      ${UI_THEMES.map(
        (t) =>
          html`<button
            type="button"
            class="ap-ui"
            role="radio"
            data-ui=${t.value}
            aria-checked=${String(t.value === ui)}
            ?disabled=${disabled}
            @click=${() => t.value !== ui && onUi(t.value)}
          >
            <span class="ap-preview ap-preview-${t.value}" aria-hidden="true"></span><b class="ap-name">${t.name}</b
            ><span class="ap-note">${t.note}</span><span class="ap-check" aria-hidden="true">✓</span>
          </button>`,
      )}
    </div>
    <div class="ap-label" id="ap-mode-title">Màu</div>
    <div class="ap-modes" role="radiogroup" aria-labelledby="ap-mode-title">
      ${COLOR_MODES.map(
        (m) =>
          html`<button
            type="button"
            class="ap-mode"
            role="radio"
            data-mode=${m.value}
            aria-checked=${String(m.value === mode)}
            ?disabled=${disabled}
            @click=${() => m.value !== mode && onMode(m.value)}
          >
            ${m.name}
          </button>`,
      )}
    </div>
  </div>`;
}

/** Sáng / Tối / Theo máy: on screen at once, then saved; a refused save puts the previous mode back. */
export async function changeMode(api: ApiClient, toast: Toast, mode: ColorMode): Promise<void> {
  const previous = currentMode();
  applyMode(mode);
  try {
    await api.updateSettings({ mode });
  } catch (err) {
    applyMode(previous);
    toast(`Không lưu được màu: ${errorMessage(err)}`);
    return;
  }
  announceAppearance({ mode });
}

/** Another UI: saved first (nothing changes if it fails), then the page fades out and reloads in it. */
export async function changeUi(api: ApiClient, toast: Toast, ui: UiTheme): Promise<void> {
  try {
    await api.updateSettings({ ui });
  } catch (err) {
    toast(`Không đổi được giao diện ${uiName(ui)}: ${errorMessage(err)}`);
    return;
  }
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.documentElement.classList.add('ui-leaving'); // before announcing: this page reloads on its own timing
  announceAppearance({ ui });
  setTimeout(() => location.reload(), still ? 0 : LEAVE_MS);
}
