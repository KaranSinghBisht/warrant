import { NextResponse, type NextRequest } from "next/server";
import {
  ACCESS_COOKIE,
  ACCESS_HEADER,
  allowedScopes,
  configuredOperatorToken,
  isSameOrigin,
  isUnsafeMethod,
  scopesForToken,
  tokensEqual,
  type Scope,
} from "@/lib/access";

/**
 * Fail-closed access gate with three principals (see `lib/access.ts`).
 *
 * Locality is deliberately irrelevant: HTTP Host/Forwarded headers are client-controlled,
 * and a hostile webpage can send requests to localhost. Every protected request therefore
 * needs a token, even during local development — and the token it needs is the one scoped
 * to that route.
 */
const PUBLIC_PATHS = [
  /^\/$/,
  /^\/access$/,
  /^\/api\/access$/,
  // The verified-run replay. Read-only, pre-recorded evidence from a real sandbox run —
  // a judge must be able to check our claims without holding an operator credential.
  /^\/replay(\/|$)/,
  /^\/api\/replay(\/|$)/,
  // Aurora Market's *pages*. It stands in for a public merchant website — a shop nobody
  // can browse would be a strange thing for an agent to shop at, and the compromised
  // listing has to be viewable to inspect the injected text. Its APIs (quote, checkout)
  // are NOT public: they stay gated and are reached server-to-server with internal auth.
  /^\/store(\/|$)/,
  /^\/_next\//,
  /^\/favicon\.ico$/,
  /^\/.*\.(?:svg|png|jpg|webp|ico|txt)$/,
];

function isPublic(pathname: string): boolean {
  return PUBLIC_PATHS.some((re) => re.test(pathname));
}

/** A human in a browser should get a login page, not a JSON error they cannot act on. */
function wantsHtml(req: NextRequest): boolean {
  if (req.nextUrl.pathname.startsWith("/api/")) return false;
  if (isUnsafeMethod(req.method)) return false;
  return (req.headers.get("accept") ?? "").includes("text/html");
}

function deny(req: NextRequest, status: number, error: string) {
  if (wantsHtml(req)) {
    const url = new URL("/access", req.url);
    url.searchParams.set("next", req.nextUrl.pathname + req.nextUrl.search);
    const res = NextResponse.redirect(url, 303);
    res.headers.set("Cache-Control", "no-store");
    return res;
  }
  return NextResponse.json({ error }, { status, headers: { "Cache-Control": "no-store" } });
}

export function proxy(req: NextRequest) {
  if (isPublic(req.nextUrl.pathname)) return NextResponse.next();

  const operatorToken = configuredOperatorToken();
  if (!operatorToken) {
    return NextResponse.json(
      { error: "control plane locked: configure WARRANT_ACCESS_TOKEN (minimum 32 characters)" },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  const headerToken = req.headers.get(ACCESS_HEADER) ?? undefined;
  const cookieToken = req.cookies.get(ACCESS_COOKIE)?.value;

  const granted = new Set<Scope>(scopesForToken(headerToken));
  const headerAuthenticated = granted.size > 0;
  // The browser session cookie is an operator login only. An agent token planted in a
  // cookie buys nothing.
  const cookieAuthenticated = tokensEqual(cookieToken, operatorToken);
  if (cookieAuthenticated) granted.add("operator");

  if (granted.size === 0) return deny(req, 401, "unauthorized");

  const permitted = allowedScopes(req.nextUrl.pathname);
  if (!permitted.some((scope) => granted.has(scope))) {
    // Deliberately explicit: this is the control we want a reader to be able to test.
    return NextResponse.json(
      { error: "insufficient scope", required: permitted },
      { status: 403, headers: { "Cache-Control": "no-store" } },
    );
  }

  // SameSite=Lax is useful defense-in-depth, not a CSRF proof. A browser mutation using
  // the cookie must originate from this exact origin. CLI/internal callers use the header.
  if (!headerAuthenticated && isUnsafeMethod(req.method) && !isSameOrigin(req.headers.get("origin"), req.nextUrl)) {
    return NextResponse.json(
      { error: "cross-origin mutation refused" },
      { status: 403, headers: { "Cache-Control": "no-store" } },
    );
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image).*)"],
};
