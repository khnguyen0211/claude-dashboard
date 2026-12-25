// <music-key>: the small speaker in the bar (plan 15). Silent when the app is opened; a click plays the quiet music of the scenery on
// screen, another one stops it.
import { html, type TemplateResult } from 'lit';
import { LightElement } from '../../shared/light-element.ts';
import { tr } from '../../shared/i18n.ts';
import { MusicPlayer } from './music-player.ts';

const SPEAKER = 'M4 9.5v5h3.500L12 18.500v-13L7.500 9.500z';
const WAVES = 'M15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11';
const CROSS = 'M16 9.500l5 5M21 9.500l-5 5';

export class MusicKey extends LightElement {
  readonly #player = new MusicPlayer(() => this.requestUpdate());

  override connectedCallback(): void {
    super.connectedCallback();
    this.#player.resume();
  }

  protected override render(): TemplateResult {
    const { on } = this.#player;
    const label = on ? tr('Turn the music off', 'Tắt nhạc') : tr('Play quiet music', 'Bật nhạc nền');
    return html`<button
      class="icon-btn"
      id="music-key"
      type="button"
      title=${label}
      aria-label=${tr('Music', 'Nhạc nền')}
      aria-pressed=${String(on)}
      @click=${() => this.#player.turn(!on)}
    >
      <svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${SPEAKER}${on ? WAVES : CROSS}" /></svg>
    </button>`;
  }
}

customElements.define('music-key', MusicKey);
