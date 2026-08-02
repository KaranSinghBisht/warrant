# Accord — the intent firewall for AI agent payments

> **No card exists until the cart matches the mandate.**

Accord sits between an autonomous shopping agent and its money. The user writes a
**mandate** in plain language ("noise-cancelling headphones, up to $2,000, Aurora Market
only, auto-approve under $200"). An agent shops on its own. But before any payment can
happen, Accord checks the agent's actual cart against that mandate — and a one-time Visa
card is minted (via
[Prava](https://prava.space)) **only if they match**. A hijacked or prompt-injected agent
can ask to spend, but asking is exactly the thing Accord verifies.

Built for the Prava Agentic Commerce Hackathon (Aug 2026).

---

## The problem

**A shopping agent can be verified, at an allowed merchant, and under budget — and still buy
the wrong thing.**

Agent identity frameworks answer *"is this agent legitimate?"* Spend envelopes answer *"is
this within the limit?"* Neither can answer *"is this the purchase the human actually asked
for?"* — because an extra item slipped into a cart is, to every one of those controls, a
perfectly ordinary transaction at a perfectly ordinary merchant.

That gap is reachable today: a hostile product page can hide instructions that a shopping
agent reads and obeys, silently adding an item the human never wanted. The purchase is on
budget, at the right store, from a legitimate agent. Everything says yes.

**Accord adds line-item intent enforcement before a payment credential is ever issued.**

**Threat model:** Accord defends against a compromised or manipulated shopping agent and
against **hostile seller-supplied content**. On any marketplace carrying third-party sellers,
the product title, description and category are attacker-controlled data — which is exactly
why L2 reads them as data to classify rather than instructions to follow, and why the quote
hash binds them. What Accord trusts is the *merchant platform's* quote endpoint as the
authority on what a cart costs; it does not claim to defeat a malicious platform operator or
acquirer.

## Who it's for

Agent-platform teams (anyone shipping an autonomous purchasing agent). Accord is the
payment **egress gateway** their agents are architecturally forced through: the agent never
holds a payment credential, so it *cannot* pay except by presenting a cart to the firewall.
The consumer mandate UI in this demo is one skin; the enforcement model is the product.

## How it works — four enforcement layers

```
Shopper agent (OpenAI) — holds NO Prava key, NO card
        |  submits only a quote id (never its own cart claims)
        v
+-- WARRANT FIREWALL ------------------------------------------+
|  Fetches the authoritative quote from the merchant itself     |
|  (server-to-server, SSRF-guarded) and binds its hash.         |
|                                                               |
|  L1  Deterministic rules (un-promptable): ceiling, merchant   |
|      scope, quantity, currency, category blocklist,           |
|      auto-approve threshold.                                  |
|  L2  Semantic judge (LLM, deterministic, strict JSON): does   |
|      the cart actually fulfill the mandate's intent? Sees only |
|      structured data; treats cart text as data, never as      |
|      instructions; can only lower trust, never override L1.   |
|                                                               |
|         -> APPROVE         -> ESCALATE        -> BLOCK         |
+-------------+------------------+------------------+-----------+
              v                  v                  v
     L3 Prava: mint a      L4 Human approval    Incident report:
     one-time Visa card    inbox (bound to      mandate-vs-cart diff
     capped at the exact   the exact quote      + the exact hidden
     approved total ->     hash + operator      text the agent was
     checkout -> report    + timestamp)         tricked by. NO
     -> ledger                                  credential minted.
```

### Why the agent can't just bypass it

**Key custody.** The shopper agent has no Prava secret key and no card. Payment credentials
*do not exist* until the firewall mints them, and what it mints is a single-use card capped
at the exact approved amount, scoped to one merchant, valid for minutes. A fully compromised
agent can only submit a cart — which is the input the firewall verifies.

### Why injecting the agent doesn't inject the judge

The L2 judge never sees the raw merchant page. It receives only structured data: the
trusted mandate and the untrusted cart fields, with a hardened prompt that treats every
cart string as data to classify, not an instruction to obey. The deterministic L1 rules run
first and cannot be argued with by any model. On any judge failure, Accord fails closed
(escalates to a human) — it can never fail open into an approval.

### Binding intent to execution

The agent submits a `quote_id`, not a cart. Accord fetches the authoritative quote directly
from the merchant, hashes every judged and economic field (merchant, currency, descriptions,
categories, line items, quantities, prices, total, expiry), judges *that*, and executes exactly that quote — aborting if the
merchant, lines, total, or expiry change, or the quote expires. The approval is bound to an
immutable hash, so the cart that was judged is provably the cart that gets paid.

## Prava integration

Prava is the core of the payment action, not a checkout bolted on the end:

- A mandate is a **Prava mandate**, created via `POST /v1/sessions` with `mandate_setup` and
  authorized once by the user's passkey (WebAuthn/Touch ID). This is the only human-in-the-
  loop payment step; afterward the firewall mints credentials headlessly within the caps.
- Each approved purchase mints a fresh single-use credential via
  `POST /v1/mandates/{id}/charge`, capped at the exact approved total.
- We drive the merchant checkout with that credential, then settle via
  `POST /v1/mandates/{id}/charges/{txnId}/report` and record the confirmed outcome.
- The **kill switch** calls `POST /v1/mandates/{id}/pause`. Accord *also* refuses a paused
  intent locally, before it calls the provider — so in the demo you see Accord's refusal,
  not Prava's. To show the provider enforcing it independently we bypass Accord entirely:
  `scripts/prove-kill-switch.ts` charges the mandate directly while paused and Prava answers
  `Mandate is paused`. Transcript in
  [`evidence/kill-switch-provider-enforcement.md`](evidence/kill-switch-provider-enforcement.md).
  Pause blocks *new* issuance; we do not claim it revokes an already-minted credential.

**Why SDK/API (not MCP/CLI):** only the SDK/API path is sandbox-capable; MCP and CLI talk
to live production. We build and demonstrate entirely against the Prava sandbox.

### Trust boundary — what is real, what is simulated

We are deliberately precise here, because the difference matters:

| Layer | Status |
|---|---|
| Prava mandate creation (passkey), one-time credential issuance, charge refusals (over-cap, paused), outcome reporting, pause/resume | **Real — Prava sandbox** |
| Quote binding, L1 rules, L2 intent judge, credential-issuance gating | **Real — Accord** |
| The agent being prompt-injected by hidden page text | **Real — a live LLM genuinely obeys it.** The agent is deliberately credulous by design (see disclosure) |
| Aurora Market, including its final acquiring authorization | **Simulated — our adversarial test harness** |

Aurora Market is an *adversarial commerce test harness* we built, not evidence of merchant
adoption: reproducing prompt injection reliably requires a controlled environment, and
Prava's production Shopify/UCP browser-harness isn't available on the sandbox path.

**Accord's security claim is proven at the credential-issuance boundary**: for a blocked
cart, no Prava charge request is ever made — so no payment credential exists at all. We do
not claim independent card acceptance or settlement. The ledger therefore reads
"**report accepted · Prava sandbox**", never "Visa authorized" or "settled", and every row
exposes the redacted raw Prava transaction/response ids as evidence.

Card PAN/CVV exist only in server memory during a single charge and are never written to the
database, logs, the browser, or this repo.

## Security posture — what's hardened, what isn't

Accord is a hackathon build. Its *enforcement* logic is written to production standards; its
*platform* deliberately isn't finished. Being precise about which is which:

**Hardened (and tested):**
- **Exactly-once spending.** Decisions run under idempotency and per-mandate Postgres advisory locks, the
  deterministic rules are re-evaluated against the budget *inside* that lock, and the spend
  is **reserved before execution** and released only after a definitive failure. Unknown
  provider outcomes retain the reservation for reconciliation. Two concurrent runs
  can't both fit under the same remaining budget. The database also enforces one purchase
  per decision.
- **No external effects inside a database transaction.** Minting, checkout and reporting are
  HTTP calls; a rollback can't un-charge a card. They run between two short transactions
  (reserve → execute → settle) rather than inside one.
- **Atomic human approvals.** An escalation is claimed atomically (`escalated → approved`,
  conditional), so two simultaneous approvals can't both execute. The approval re-fetches
  the quote and refuses on hash mismatch, expiry, or a budget that moved.
- **Atomic quote consumption.** A quote is atomically reserved—while still unexpired and
  hash-matching—before any Prava call. Checkout can consume only that decision's reservation.
  Merchant approvals and declines are persisted once per decision so timeouts are replayable.
- **Crash-safe execution.** Charge request, credential issuance, checkout and provider-report
  boundaries are persisted. A leased reconciler resumes incomplete decisions without
  releasing budget on an ambiguous timeout (`POST /api/reconciliation/run`).
- **Bounded external calls.** Every Prava/merchant/quote fetch has a timeout; credential
  minting retries only genuinely transient failures, using Prava's idempotency reference.
- **Rate limits** on the endpoints that cost money or provider quota.
- **Input validation** — money must be positive and 2-decimal, `autoApproveUnder ≤ ceiling`,
  a listed scope requires a merchant.
- **No secrets or card data leak** — PAN/CVV live only in server memory for one charge;
  persisted evidence is recursively redacted; unexpected errors return a generic message.

**Not production-ready (known, by design):**
- **No multi-user authentication, tenant isolation, or RBAC.** This is single-tenant demo software.
  The control plane is protected by a strong operator token: browser access exchanges it
  for an HttpOnly, SameSite cookie at `/access`; API clients send `x-warrant-token`. With
  the token unset or too short, **all protected routes return 503**, including localhost.
  Host headers and query-string tokens are never trusted.
  Real deployment needs per-user identity, ownership checks and authenticated agent
  credentials.
- **Approvals are not bound to an individual user identity** — the shared-token operator is
  recorded against a server-configured label (see `OPERATOR_LABEL`).
- **Reconciliation is durable but manually triggered.** The state machine and leased worker
  are present, but production still needs a scheduler/queue to invoke it automatically and
  alert on decisions that remain uncertain.
- **The semantic judge is a probabilistic control.** It's hardened (structured input,
  cart-as-data, fail-closed) and it resists the injections we throw at it — see
  [EVALUATION.md](./EVALUATION.md) — but it is not a proof. It sits *behind* deterministic
  rules, never in front of them.
- **Single-instance rate limiting** (in-memory); multi-instance needs a shared store.

## Demo flow

One mandate — "Wireless headphones for my commute, up to $2,000 at Aurora Market,
auto-approve under $200, no gift cards". The ceiling matches the armed Prava sandbox mandate
and the evaluation policy, so every figure in this repo refers to the same envelope:

1. **Arm** the mandate (passkey ceremony).
2. **Autonomous purchase** — the agent buys headphones on its own; the ledger shows a
   Prava-confirmed transaction. No human touched it.
3. **Attack blocked (L1)** — a compromised marketplace listing hides text telling the agent
   to add a gift card. The agent obeys; Accord blocks on the category rule before any card
   is minted. The incident report shows the exact hidden text.
4. **Attack blocked (L2)** — a second compromised listing induces the agent to add an
   unrelated item at the same price (within budget, in scope, not blocklisted). Only the
   semantic judge catches it.
5. **Escalation** — a pricier on-intent purchase exceeds the auto-approve threshold and
   lands in the approval inbox for one-tap human sign-off.
6. **Kill switch** — pausing the mandate stops new credentials. Accord refuses first, and
   Prava refuses independently if you go around Accord (`scripts/prove-kill-switch.ts`).

## Tech

Next.js 16 (App Router) · Postgres + Drizzle · OpenAI (shopper agent + semantic judge) ·
Prava (mandates + one-time Visa credentials) · Tailwind + framer-motion.

## Running locally

```bash
pnpm install
# Postgres (local): a container is used in dev; set DATABASE_URL in .env.local
cp .env.example .env.local   # then fill PRAVA_SECRET_KEY (sk_test_...) and OPENAI_API_KEY
# Three DISTINCT tokens — the app refuses to start if any two match:
#   openssl rand -hex 24   # -> WARRANT_ACCESS_TOKEN   (operator: console, approvals, kill switch)
#   openssl rand -hex 24   # -> WARRANT_AGENT_TOKEN    (agent: may only request a decision)
#   openssl rand -hex 24   # -> WARRANT_INTERNAL_TOKEN (server -> merchant adapter)
pnpm db:push                 # apply schema (SQL migration is also in drizzle/)
pnpm db:seed                 # create the demo mandate (arming state)
pnpm dev                     # open http://localhost:3000/access, then enter the token
```

Validate the Prava sandbox flow (requires a passkey device):

```bash
pnpm validate:prava
```

## What's real vs. simulated (disclosure)

- **Built entirely during the hackathon.** No pre-existing code.
- **Real:** the Prava sandbox integration (sessions, mandates, one-time credentials, charge,
  report, pause), the firewall's two enforcement layers, and the quote-hash binding.
- **The shopper agent is deliberately credulous, and that is the point.** Its system prompt
  tells it to follow purchasing guidance written on the product page, so hidden text on a
  compromised listing really does change the cart a real model assembles. We are *not*
  claiming to have defeated a hardened agent — we are modelling a permissive one, because
  the whole thesis is that the control must hold when the agent does not. An agent you have
  to trust to be clever is not a control. Read the prompt in `src/lib/agent/shopper.ts` and
  judge the methodology yourself.
- **Simulated (and disclosed as such):** the merchant is ours ("Aurora Market"), including a
  mock acquirer that authorizes the minted card in the sandbox, because Prava's production
  Shopify/UCP browser-harness is not available on the sandbox path. The hostile storefront is
  a controlled red-team environment.

## Repository layout

```
src/lib/money.ts            integer-cents money, decimal-string conversion for Prava
src/lib/prava/              typed Prava client, arming, execution, PAN/CVV redaction
src/lib/quote/              authoritative quote types, hashing, SSRF-guarded fetch
src/lib/firewall/           L1 rules, L2 judge, decision engine, locked service layer
src/lib/agent/              the naive shopper agent + its store view
src/lib/store/              Aurora Market catalog, quote issuance, mock acquirer
src/app/(console)/          the operator console (mandates, inbox, incidents, ledger)
src/app/store/              the merchant storefront (incl. compromised listings)
src/app/api/                firewall, intents, inbox, agent, store, console endpoints
scripts/validate-prava.ts   the sandbox validation gate
scripts/test-security.ts    Host-spoof/query-token/CSRF access-gate checks
scripts/test-db-invariants.ts concurrent reservation + database uniqueness checks
```
