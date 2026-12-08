import { afterEach, describe, expect, it, vi } from "vitest";
import { handleRawgProxy, withoutKey } from "./rawgProxy";

const ORIGIN = "https://embed.example";
const KEY = "secret-key";

function request(path: string, headers: Record<string, string> = {}) {
  return new Request(`${ORIGIN}/api/rawg?path=${path}`, {
    headers: {
      referer: `${ORIGIN}/`,
      "sec-fetch-site": "same-origin",
      "sec-fetch-dest": "empty",
      ...headers,
    },
  });
}

afterEach(() => vi.unstubAllGlobals());

describe("handleRawgProxy", () => {
  it("forwards an allowed request with the key, and strips the key from the reply", async () => {
    const fetchMock = vi.fn(
      async (_input: RequestInfo | URL) =>
        new Response(
          `{"next":"https://api.rawg.io/api/games?key=${KEY}&page=2"}`,
        ),
    );
    vi.stubGlobal("fetch", fetchMock);
    const res = await handleRawgProxy(
      request("games&search=zelda&page_size=5"),
      KEY,
    );
    expect(res.status).toBe(200);
    expect(await res.text()).not.toContain(KEY);
    const target = new URL(String(fetchMock.mock.calls[0][0]));
    expect([
      target.pathname,
      target.searchParams.get("search"),
      target.searchParams.get("key"),
    ]).toEqual(["/api/games", "zelda", KEY]);
  });

  it("refuses requests from other sites, frames and links", async () => {
    const refused: Record<string, string>[] = [
      { referer: "https://other.example/" },
      { "sec-fetch-site": "cross-site" },
      { "sec-fetch-dest": "iframe" },
      { referer: "" },
    ];
    for (const headers of refused) {
      expect(
        (await handleRawgProxy(request("games", headers), KEY)).status,
      ).toBe(403);
    }
  });

  it("refuses endpoints and query parameters the embed never uses", async () => {
    vi.stubGlobal("fetch", vi.fn());
    expect((await handleRawgProxy(request("creators"), KEY)).status).toBe(404);
    expect((await handleRawgProxy(request("games&key=mine"), KEY)).status).toBe(
      400,
    );
    expect(
      (await handleRawgProxy(request("games&page_size=40"), KEY)).status,
    ).toBe(400);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("answers 503 without a key", async () => {
    expect((await handleRawgProxy(request("games"), undefined)).status).toBe(
      503,
    );
  });
});

describe("withoutKey", () => {
  it("drops the key parameter and keeps the rest of the link", () => {
    expect(withoutKey(`a?key=${KEY}&page=2 b?page=2&key=${KEY}`, KEY)).toBe(
      "a?page=2 b?page=2",
    );
  });
});
