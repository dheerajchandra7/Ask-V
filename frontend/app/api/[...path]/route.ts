import { NextRequest } from "next/server";

export const dynamic = "force-dynamic";

async function proxy(request: NextRequest) {
  const backendUrl = process.env.BACKEND_URL;
  if (!backendUrl) {
    console.error("BACKEND_URL is not configured.");
    return new Response("Backend service is not configured.", { status: 503 });
  }

  let target: URL;
  try {
    const base = new URL(backendUrl);
    if (base.protocol !== "http:" && base.protocol !== "https:") {
      throw new Error("BACKEND_URL must use HTTP or HTTPS.");
    }
    target = new URL(`${request.nextUrl.pathname}${request.nextUrl.search}`, base);
  } catch (error) {
    console.error("Invalid BACKEND_URL configuration.", error);
    return new Response("Backend service is misconfigured.", { status: 500 });
  }

  const headers = new Headers();
  for (const name of ["authorization", "content-type", "accept"]) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }

  try {
    const response = await fetch(target, {
      method: request.method,
      headers,
      body: ["GET", "HEAD"].includes(request.method) ? undefined : await request.arrayBuffer(),
      cache: "no-store",
      redirect: "manual",
    });

    const responseHeaders = new Headers();
    for (const name of ["cache-control", "content-disposition", "content-type", "retry-after"]) {
      const value = response.headers.get(name);
      if (value) responseHeaders.set(name, value);
    }
    return new Response(response.body, {
      status: response.status,
      headers: responseHeaders,
    });
  } catch (error) {
    console.error("Backend request failed.", error);
    return new Response("Backend service is unavailable.", { status: 502 });
  }
}

export const GET = proxy;
export const POST = proxy;
export const PUT = proxy;
export const PATCH = proxy;
export const DELETE = proxy;
