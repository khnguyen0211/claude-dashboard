// Icons of a project's page (inline SVG, colour from the text): folder, file, copy.
import { html } from 'lit';

export const FOLDER_ICON = html`<svg
  viewBox="0 0 24 24"
  width="15"
  height="15"
  fill="none"
  stroke="currentColor"
  stroke-width="1.8"
  stroke-linejoin="round"
  aria-hidden="true"
>
  <path d="M3 7.5A1.5 1.5 0 0 1 4.5 6H9l2 2h8.5A1.5 1.5 0 0 1 21 9.5v8a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5z" />
</svg>`;

export const FILE_ICON = html`<svg
  viewBox="0 0 24 24"
  width="14"
  height="14"
  fill="none"
  stroke="currentColor"
  stroke-width="1.8"
  stroke-linejoin="round"
  aria-hidden="true"
>
  <path d="M6 3h8l4 4v14H6z" />
  <path d="M14 3v4h4" />
</svg>`;

export const COPY_ICON = html`<svg
  viewBox="0 0 24 24"
  width="14"
  height="14"
  fill="none"
  stroke="currentColor"
  stroke-width="1.8"
  stroke-linejoin="round"
  aria-hidden="true"
>
  <rect x="8" y="8" width="12" height="12" rx="2" />
  <path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3" />
</svg>`;
