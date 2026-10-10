// /api/handbook/* for the handbook page: Markdown pages in handbook/ and the setup map of this machine.
import type { HandbookPage, HandbookPageSummary } from '../../src/domain/handbook/handbook-page.ts';
import type { ApiClient } from '../shared/api-client.ts';
import type { SetupMap } from './setup-map/setup-map-types.ts';

export type { HandbookPage, HandbookPageSummary };

const pagePath = (id: string) => `/api/handbook/pages/${encodeURIComponent(id)}`;

export class HandbookApi {
  readonly #api: ApiClient;

  constructor(api: ApiClient) {
    this.#api = api;
  }

  pages = () => this.#api.request<HandbookPageSummary[]>('/api/handbook');
  page = (id: string) => this.#api.request<HandbookPage>(pagePath(id));
  /** Refused (PAGE_VERSION_CONFLICT) when the file changed since `baseVersion` was read. */
  save = (id: string, content: string, baseVersion: string) => this.#api.request<HandbookPage>(pagePath(id), { content, baseVersion });
  create = (title: string) => this.#api.request<HandbookPage>('/api/handbook/pages', { title });
  setupMap = () => this.#api.request<SetupMap>('/api/handbook/setup-map');
}
