// The browser embed's RAWG proxy (api/rawg.ts): only the endpoints and query
// parameters the embed uses, and only for pages on the embed's own origin.
// The key stays on the server.

const RAWG_API_BASE = "https://api.rawg.io/api";
const ALLOWED_QUERY_PARAMS = new Set([
  "search",
  "platforms",
  "search_precise",
  "page_size",
]);
const ALLOWED_PATHS = [
  /^platforms$/,
  /^games$/,
  /^games\/[a-z0-9_-]+$/i,
  /^games\/[a-z0-9_-]+\/movies$/i,
];

function jsonResponse(body: unknown, status: number): Response {
  return Response.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export function isAllowedPath(path: string): boolean {
  return (
    path.length <= 160 && ALLOWED_PATHS.some((pattern) => pattern.test(path))
  );
}

/** False when the query holds anything the embed never sends. */
export function copyAllowedQuery(
  source: URLSearchParams,
  target: URLSearchParams,
): boolean {
  for (const [key, value] of source.entries()) {
    if (!ALLOWED_QUERY_PARAMS.has(key) || value.length > 120) return false;
    target.append(key, value);
  }
  const pageSize = target.get("page_size");
  return !pageSize || (/^\d{1,2}$/.test(pageSize) && Number(pageSize) <= 10);
}

/** Only fetches from a page on this origin, never a link, a frame or another site. */
export function isAllowedRequest(request: Request): boolean {
  if (request.method !== "GET") return false;
  const fetchSite = request.headers.get("sec-fetch-site");
  if (fetchSite && fetchSite !== "same-origin") return false;
  const fetchDest = request.headers.get("sec-fetch-dest");
  if (fetchDest && fetchDest !== "empty") return false;
  const referer = request.headers.get("referer");
  if (!referer) return false;
  try {
    return new URL(referer).origin === new URL(request.url).origin;
  } catch {
    return false;
  }
}

const escapeRegExp = (value: string) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * The body with the API key taken out. RAWG's `next`/`previous` paging links
 * repeat the request's query, key included, and would hand it to the browser.
 */
export function withoutKey(body: string, apiKey: string): string {
  const param = new RegExp(`([?&])key=${escapeRegExp(apiKey)}(&)?`, "g");
  return body
    .replace(param, (_match, separator: string, more?: string) =>
      more ? separator : "",
    )
    .replaceAll(apiKey, "");
}

/** `path` is the part after /api/rawg/, which vercel.json passes as ?path=. */
export async function handleRawgProxy(
  request: Request,
  apiKey: string | undefined,
): Promise<Response> {
  if (!isAllowedRequest(request))
    return jsonResponse({ detail: "Forbidden" }, 403);
  if (!apiKey) {
    console.error("[RAWG proxy] RAWG_API_KEY is not configured");
    return jsonResponse({ detail: "RAWG proxy not configured" }, 503);
  }

  const query = new URL(request.url).searchParams;
  const path = (query.get("path") ?? "").trim();
  query.delete("path");
  if (!isAllowedPath(path))
    return jsonResponse({ detail: "Unsupported RAWG endpoint" }, 404);

  const target = new URL(`${RAWG_API_BASE}/${path}`);
  if (!copyAllowedQuery(query, target.searchParams))
    return jsonResponse({ detail: "Unsupported RAWG query" }, 400);
  target.searchParams.set("key", apiKey);

  try {
    const upstream = await fetch(target, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(10_000),
    });
    if (!upstream.ok) {
      console.error(`[RAWG proxy] Upstream ${upstream.status} for /${path}`);
      return jsonResponse({ detail: "RAWG request failed" }, upstream.status);
    }
    return new Response(withoutKey(await upstream.text(), apiKey), {
      status: 200,
      headers: {
        "Content-Type":
          upstream.headers.get("content-type") ?? "application/json",
        "Cache-Control": "private, max-age=300",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("[RAWG proxy] Upstream request failed", error);
    return jsonResponse({ detail: "RAWG request unavailable" }, 502);
  }
}
