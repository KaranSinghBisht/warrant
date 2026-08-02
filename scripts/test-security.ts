/** Offline adversarial checks for the control-plane access gate. */
import assert from "node:assert/strict";
import { NextRequest } from "next/server";
import { proxy } from "../src/proxy";
import { ACCESS_COOKIE, ACCESS_HEADER, tokensEqual } from "../src/lib/access";

const TOKEN = "0123456789abcdef0123456789abcdef";
const AGENT_TOKEN = "agent0123456789abcdef0123456789abcdef";
const INTERNAL_TOKEN = "internal0123456789abcdef0123456789abcdef";

function request(path: string, init?: ConstructorParameters<typeof NextRequest>[1]) {
  return new NextRequest(`http://192.168.1.20:3000${path}`, init);
}

function status(path: string, init?: ConstructorParameters<typeof NextRequest>[1]) {
  return proxy(request(path, init)).status;
}

delete process.env.WARRANT_ACCESS_TOKEN;
delete process.env.WARRANT_AGENT_TOKEN;
delete process.env.WARRANT_INTERNAL_TOKEN;
assert.equal(status("/api/intents", { headers: { host: "localhost" } }), 503, "Host spoof must not unlock APIs");
assert.equal(status("/console", { headers: { host: "127.0.0.1" } }), 503, "loopback-looking Host must fail closed");
assert.equal(status("/"), 200, "landing page remains public");
assert.equal(status("/access"), 200, "access form remains public");
assert.equal(status("/replay"), 200, "public verified-run replay needs no credential");

process.env.WARRANT_ACCESS_TOKEN = TOKEN;
process.env.WARRANT_AGENT_TOKEN = AGENT_TOKEN;
process.env.WARRANT_INTERNAL_TOKEN = INTERNAL_TOKEN;
assert.equal(status(`/api/intents?token=${TOKEN}`), 401, "query strings must never authenticate");
assert.equal(status("/api/intents", { headers: { [ACCESS_HEADER]: TOKEN } }), 200, "header token should authenticate");
assert.equal(status("/api/intents", { headers: { [ACCESS_HEADER]: `${TOKEN}x` } }), 401, "near-match must fail");

// ---------------------------------------------------------------------------
// Separation of duties. This is the product claim, so it is the test that matters:
// a fully compromised purchasing agent must not be able to approve the escalation
// it triggered, undo the kill switch, or read the human's queue.
// ---------------------------------------------------------------------------
const asAgent = { [ACCESS_HEADER]: AGENT_TOKEN };
assert.equal(
  status("/api/agent/run", { method: "POST", headers: asAgent }),
  200,
  "the agent may request a decision — that is its entire vocabulary",
);
for (const path of [
  "/api/inbox",
  "/api/inbox/2f1c9a54-0000-4000-8000-000000000000/approve",
  "/api/intents/2f1c9a54-0000-4000-8000-000000000000/resume",
  "/api/intents/2f1c9a54-0000-4000-8000-000000000000/arm",
  "/api/ledger",
  "/api/reconciliation/run",
  "/console",
]) {
  assert.equal(
    status(path, { method: "POST", headers: asAgent }),
    403,
    `agent token must be refused at ${path}`,
  );
}

// The merchant adapter is reachable by Warrant's own server, not by the agent.
assert.equal(
  status("/api/store/aurora/quote", { method: "POST", headers: { [ACCESS_HEADER]: INTERNAL_TOKEN } }),
  200,
  "internal token reaches the merchant adapter",
);
assert.equal(
  status("/api/store/aurora/quote", { method: "POST", headers: asAgent }),
  403,
  "agent token must not reach the merchant adapter directly",
);
assert.equal(
  status("/api/inbox/2f1c9a54-0000-4000-8000-000000000000/approve", {
    method: "POST",
    headers: { [ACCESS_HEADER]: INTERNAL_TOKEN },
  }),
  403,
  "internal service token must not approve escalations",
);

// A stolen agent token planted in the browser session cookie buys nothing.
assert.equal(
  status("/console", {
    headers: { cookie: `${ACCESS_COOKIE}=${AGENT_TOKEN}`, accept: "text/html" },
  }),
  303,
  "agent token in the session cookie must not open the console",
);

const cookie = `${ACCESS_COOKIE}=${TOKEN}`;
assert.equal(
  status("/api/intents", { method: "POST", headers: { cookie, origin: "https://evil.example" } }),
  403,
  "cookie-authenticated cross-origin mutation must fail",
);
assert.equal(
  status("/api/intents", { method: "POST", headers: { cookie, origin: "http://192.168.1.20:3000" } }),
  200,
  "same-origin cookie mutation should pass",
);
assert.equal(
  status("/api/intents", { method: "POST", headers: { [ACCESS_HEADER]: TOKEN, origin: "https://evil.example" } }),
  200,
  "non-browser header clients do not depend on Origin",
);

// A browser that lost its session gets the login page, not JSON it cannot act on.
const htmlRequest = { headers: { accept: "text/html,application/xhtml+xml" } };
assert.equal(status("/console", htmlRequest), 303, "unauthenticated page load should redirect to /access");
assert.equal(status("/api/ledger", htmlRequest), 401, "API callers still receive JSON 401");

// Sample values from .env.example must never function as a credential.
process.env.WARRANT_ACCESS_TOKEN = "replace-with-at-least-32-random-characters";
assert.equal(
  status("/api/intents", { headers: { [ACCESS_HEADER]: "replace-with-at-least-32-random-characters" } }),
  503,
  "the .env.example placeholder must not authenticate",
);
process.env.WARRANT_ACCESS_TOKEN = TOKEN;

assert.equal(tokensEqual(TOKEN, TOKEN), true);
assert.equal(tokensEqual(undefined, TOKEN), false);
assert.equal(tokensEqual(`${TOKEN.slice(0, -1)}0`, TOKEN), false);

console.log("ALL CONTROL-PLANE SECURITY CHECKS PASSED");
