import { fetchWithSsrFGuard } from "../../src/infra/net/fetch-guard.js";
import { hasProxyEnvConfigured } from "../../src/infra/net/proxy-env.js";
import { DEFAULT_FETCH_TIMEOUT_MS } from "./oauth.shared.js";

export async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = DEFAULT_FETCH_TIMEOUT_MS,
): Promise<Response> {
  const { response, release } = await fetchWithSsrFGuard({
    url,
    init,
    timeoutMs,
    // OAuth targets are trusted first-party Google endpoints; honour env proxy
    // so users behind mandatory proxies can complete the flow.
    ...(hasProxyEnvConfigured() ? { mode: "trusted_env_proxy" as const } : {}),
  });
  try {
    const body = await response.arrayBuffer();
    return new Response(body, {
      status: response.status,
      statusText: response.statusText,
      headers: response.headers,
    });
  } finally {
    await release();
  }
}
