// Table-driven API router: one line per endpoint (`router.post('/api/accounts/:id/switch', ...)`),
// replacing the string `switch` statements. Handlers get a context and RETURN their JSON result,
// so they stay free of `res` plumbing. Access is declared per route: 'session' (default) needs a
// passkey session, 'public' does not (the handler still sees `ctx.authenticated`).
import type { IncomingMessage } from 'node:http';
import { DomainError } from '../../domain/shared/domain-error.ts';
import { readJsonObject, type JsonObject } from './request-body.ts';

export type HttpMethod = 'GET' | 'POST';
export type RouteAccess = 'public' | 'session';

export interface RouteContext {
  readonly req: IncomingMessage;
  readonly params: Readonly<Record<string, string>>;
  readonly query: URLSearchParams;
  readonly authenticated: boolean;
  /** JSON object body (read once, on demand); `maxChars` overrides the default limit. */
  body(maxChars?: number): Promise<JsonObject>;
}

export interface JsonResult {
  readonly status?: number;
  readonly body: unknown;
  readonly headers?: Readonly<Record<string, string>>;
}

export type RouteHandler = (ctx: RouteContext) => JsonResult | Promise<JsonResult>;

interface Route {
  readonly method: HttpMethod;
  readonly segments: readonly string[];
  readonly access: RouteAccess;
  readonly handler: RouteHandler;
}

export interface RouteMatch {
  readonly route: Route;
  readonly params: Record<string, string>;
}

const splitPath = (path: string): string[] => path.split('/').filter(Boolean);

function decodeSegment(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch (err) {
    throw new DomainError('INVALID_REQUEST', {}, { cause: err });
  }
}

/** `ok(body)` = 200 JSON; extra headers (e.g. Set-Cookie) optional. */
export const ok = (body: unknown, headers?: Record<string, string>): JsonResult => (headers ? { body, headers } : { body });

export class Router {
  readonly #routes: Route[] = [];

  get(pattern: string, handler: RouteHandler, access: RouteAccess = 'session'): this {
    return this.#add('GET', pattern, handler, access);
  }

  post(pattern: string, handler: RouteHandler, access: RouteAccess = 'session'): this {
    return this.#add('POST', pattern, handler, access);
  }

  /** First route whose method and segments match; `:name` segments become params. */
  match(method: string, path: string): RouteMatch | null {
    const parts = splitPath(path);
    for (const route of this.#routes) {
      if (route.method !== method || route.segments.length !== parts.length) continue;
      const params: Record<string, string> = {};
      const matches = route.segments.every((segment, i) => {
        const part = parts[i] as string;
        if (segment.startsWith(':')) {
          params[segment.slice(1)] = decodeSegment(part);
          return true;
        }
        return segment === part;
      });
      if (matches) return { route, params };
    }
    return null;
  }

  #add(method: HttpMethod, pattern: string, handler: RouteHandler, access: RouteAccess): this {
    this.#routes.push({ method, segments: splitPath(pattern), access, handler });
    return this;
  }
}

/** Context for a matched route; the body stream is read at most once. */
export function createRouteContext(req: IncomingMessage, match: RouteMatch, authenticated: boolean): RouteContext {
  const url = new URL(req.url ?? '/', 'http://localhost');
  let body: Promise<JsonObject> | null = null;
  return {
    req,
    params: match.params,
    query: url.searchParams,
    authenticated,
    body: (maxChars) => (body ??= readJsonObject(req, maxChars)),
  };
}
