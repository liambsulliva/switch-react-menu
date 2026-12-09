import { handleRawgProxy } from "../src/lib/rawgProxy.js";

export function GET(request: Request): Promise<Response> {
  return handleRawgProxy(request, process.env.RAWG_API_KEY);
}
