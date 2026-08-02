import { NextResponse } from "next/server";
import { ACCESS_COOKIE, configuredOperatorToken, tokensEqual } from "@/lib/access";
import { enforceRateLimit } from "@/lib/rate-limit";
import { route } from "@/lib/http";

export async function POST(req: Request) {
  return route(async () => {
    enforceRateLimit({ key: "access-login", limit: 8, windowMs: 60_000 });
    const expected = configuredOperatorToken();
    if (!expected) {
      return NextResponse.json({ error: "access token is not configured" }, { status: 503 });
    }

    const contentType = req.headers.get("content-type") ?? "";
    let supplied = "";
    if (contentType.includes("application/json")) {
      const body = (await req.json().catch(() => ({}))) as { token?: unknown };
      supplied = typeof body.token === "string" ? body.token : "";
    } else {
      const form = await req.formData().catch(() => null);
      const value = form?.get("token");
      supplied = typeof value === "string" ? value : "";
    }

    if (!tokensEqual(supplied, expected)) {
      return NextResponse.json({ error: "unauthorized" }, { status: 401 });
    }

    // Return the operator to the page the gate intercepted. Only a site-relative path is
    // honoured — a caller-supplied absolute URL here would be an open redirect.
    const requested = new URL(req.url).searchParams.get("next") ?? "";
    const destination = /^\/(?!\/)/.test(requested) ? requested : "/console";

    const res = NextResponse.redirect(new URL(destination, req.url), 303);
    res.cookies.set(ACCESS_COOKIE, expected, {
      httpOnly: true,
      sameSite: "strict",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 12,
    });
    res.headers.set("Cache-Control", "no-store");
    return res;
  });
}
