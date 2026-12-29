import { NextRequest, NextResponse } from "next/server";

const API_BASE_URL = process.env.API_BASE_URL ?? "https://localhost:7100";

async function proxy(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params;
  const search = request.nextUrl.search;
  const targetUrl = `${API_BASE_URL}/api/v1/${path.join("/")}${search}`;

  const headers = new Headers();
  const forwardHeaders = [
    "accept",
    "content-type",
    "cookie",
    "x-csrf-token",
    "x-context-version",
    "x-request-id",
    "origin",
  ];

  for (const name of forwardHeaders) {
    const val = request.headers.get(name);
    if (val) {
      headers.set(name, val);
    }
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
    const copyHeaders = [
      "content-type",
      "cache-control",
      "location",
      "retry-after",
      "www-authenticate",
    ];

    for (const name of copyHeaders) {
      const val = upstream.headers.get(name);
      if (val) {
        responseHeaders.set(name, val);
      }
    }

    const setCookies = upstream.headers.getSetCookie?.() ?? [];
    for (const cookie of setCookies) {
      responseHeaders.append("set-cookie", cookie);
    }

    if (upstream.status === 204) {
      return new NextResponse(null, { status: 204, headers: responseHeaders });
    }

    const payload = await upstream.arrayBuffer();
    return new NextResponse(payload, {
      status: upstream.status,
      headers: responseHeaders,
    });
  } catch {
    return NextResponse.json(
      {
        type: "urn:drugs4u:problem:unavailable",
        title: "API backend unreachable",
        status: 503,
        code: "unavailable",
        correlationId: "PROXY503",
      },
      { status: 503, headers: { "cache-control": "no-store" } }
    );
  }
}

export const GET = proxy;
export const POST = proxy;
export const PUT = proxy;
export const PATCH = proxy;
export const DELETE = proxy;
