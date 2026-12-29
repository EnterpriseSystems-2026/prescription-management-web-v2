interface Fetcher {
  fetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response>;
}

interface Env {
  ASSETS: Fetcher;
  API_BASE_URL: string;
}

const FORWARD_HEADERS = [
  "accept",
  "content-type",
  "cookie",
  "x-csrf-token",
  "x-context-version",
  "x-request-id",
  "origin",
];

const COPY_RESPONSE_HEADERS = [
  "content-type",
  "cache-control",
  "location",
  "retry-after",
  "www-authenticate",
];

const worker = {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname.startsWith("/api/v1/")) {
      const apiBase = (env.API_BASE_URL || "").replace(/\/+$/, "");
      if (!apiBase) {
        return Response.json(
          {
            type: "urn:drugs4u:problem:unavailable",
            title: "API_BASE_URL is not configured",
            status: 503,
            code: "unavailable",
            correlationId: "CFWORKER503",
          },
          { status: 503, headers: { "cache-control": "no-store" } }
        );
      }

      const targetUrl = `${apiBase}${url.pathname}${url.search}`;
      const headers = new Headers();
      for (const name of FORWARD_HEADERS) {
        const value = request.headers.get(name);
        if (value) headers.set(name, value);
      }

      const hasBody = !["GET", "HEAD"].includes(request.method.toUpperCase());
      const body = hasBody ? await request.arrayBuffer() : undefined;

      try {
        const upstream = await fetch(targetUrl, {
          method: request.method,
          headers,
          body,
          redirect: "manual",
        });

        const responseHeaders = new Headers();
        for (const name of COPY_RESPONSE_HEADERS) {
          const value = upstream.headers.get(name);
          if (value) responseHeaders.set(name, value);
        }

        const setCookies =
          typeof (upstream.headers as Headers & { getSetCookie?: () => string[] }).getSetCookie === "function"
            ? (upstream.headers as Headers & { getSetCookie: () => string[] }).getSetCookie()
            : [];
        for (const cookie of setCookies) {
          responseHeaders.append("set-cookie", cookie);
        }

        if (upstream.status === 204) {
          return new Response(null, { status: 204, headers: responseHeaders });
        }

        return new Response(upstream.body, {
          status: upstream.status,
          headers: responseHeaders,
        });
      } catch {
        return Response.json(
          {
            type: "urn:drugs4u:problem:unavailable",
            title: "API backend unreachable",
            status: 503,
            code: "unavailable",
            correlationId: "CFPROXY503",
          },
          { status: 503, headers: { "cache-control": "no-store" } }
        );
      }
    }

    return env.ASSETS.fetch(request);
  },
};

export default worker;
