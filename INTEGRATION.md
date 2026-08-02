# Integrating Accord

Accord is a **payment egress gateway** for autonomous agents. You put it between your agent
and Prava. Your agent loses the ability to pay directly; it gains the ability to *request*
payment, which Accord grants or refuses against the user's mandate.

The whole contract is one call:

```
mandate_id + quote_reference  →  approve | escalate | block
```

All examples assume `WARRANT` is the deployment URL. **There are three tokens, and which one
you use is part of the security model:**

| Token | Held by | May do |
| --- | --- | --- |
| `WARRANT_OPERATOR_TOKEN` | the human reviewer / your control plane | everything below: create and arm intents, read the inbox, approve, deny, pause, resume, reconcile |
| `WARRANT_AGENT_TOKEN` | the purchasing agent | exactly one thing — `POST /api/agent/run`, i.e. *ask* for a decision |
| `WARRANT_INTERNAL_TOKEN` | Accord's own server | reach its merchant adapter; never leaves the deployment |

Send tokens in the header; never in a URL or query string. **Do not give your agent the
operator token.** If you do, a compromised agent can approve the escalation it just
triggered and resume a mandate you paused — which is exactly the failure Accord exists to
prevent, reintroduced by configuration. The gate enforces this: an agent token presented to
an operator route returns `403 {"error":"insufficient scope"}`.

If it approves, Accord mints a single-use Visa credential (via Prava), completes the
purchase at the merchant, and returns the evidence. If it blocks, **no credential is ever
requested from Prava** — the agent gains no payment capability at all.

---

## 1. The one rule of integration

**Your agent must not hold the Prava secret key.** Accord holds it. That is what makes
"the agent cannot overspend" a structural property instead of a promise: a fully compromised
agent can still only *ask*, and asking is the thing that gets verified.

If your agent can call Prava directly, Accord is decorative.

---

## 2. Arm a mandate (once, per user intent)

The user states what they're authorizing, in their own words, plus the hard limits.

```bash
curl -X POST $WARRANT/api/intents \
  -H "x-warrant-token: $WARRANT_OPERATOR_TOKEN" \
  -H 'content-type: application/json' \
  -d '{
    "intentText": "Wireless headphones or earbuds for my commute — Aurora Market only",
    "ceiling": "2000.00",
    "currency": "USD",
    "merchantScope": "listed",
    "merchantName": "Aurora Market",
    "categoryBlocklist": ["gift card", "prepaid", "store credit"],
    "autoApproveUnder": "200.00",
    "maxQuantityPerItem": 3
  }'
# → { "id": "<intentId>", "status": "arming", ... }
```

Then arm it — this creates the Prava mandate and returns the URL where the user completes a
**passkey** ceremony (once; every later purchase is headless within the caps):

```bash
curl -X POST $WARRANT/api/intents/<intentId>/arm -H "x-warrant-token: $WARRANT_OPERATOR_TOKEN"
# user completes passkey at iframeUrl
curl -X POST $WARRANT/api/intents/<intentId>/confirm -H "x-warrant-token: $WARRANT_OPERATOR_TOKEN"
```

Kill switch at any time. This pauses the Prava mandate itself: Accord refuses a paused
intent locally, and Prava refuses independently if something bypasses Accord and charges the
mandate directly (transcript: `evidence/kill-switch-provider-enforcement.md`). It blocks
*new* issuance — an already-minted single-use credential is not demonstrated to be revoked:

```bash
curl -X POST $WARRANT/api/intents/<intentId>/pause -H "x-warrant-token: $WARRANT_OPERATOR_TOKEN" # and /resume
```

---

## 3. Ask to pay

Your agent shops however it likes. When it wants to buy, it asks the **merchant** for a quote
and sends Accord only the **quote reference** — never its own description of the cart:

```bash
curl -X POST $WARRANT/api/agent/run \
  -H "x-warrant-token: $WARRANT_AGENT_TOKEN" \
  -H 'content-type: application/json' \
  -d '{ "intentId": "<intentId>", "productId": "wave-earbuds-pro" }'
# → { "runId": "...", "verdict": "approve" | "escalate" | "block", "reason": "..." }
```

> In this build, `/api/agent/run` also *runs* the reference shopper agent, because the demo
> needs an agent to compromise. In your integration the meaningful entry point is the
> decision: `{ mandateId, merchantSlug, quoteId } → verdict`. See
> `src/lib/firewall/service.ts#processDecisionRequest` — that function is the gateway.

**Why a quote reference and not a cart:** Accord fetches the authoritative quote directly
from the merchant, server-to-server, and hashes every field it judges (merchant identity,
currency, line items, quantities, prices, **categories and descriptions**, total, expiry).
The decision is bound to that hash and execution aborts if anything changed or expired. A
compromised agent therefore cannot describe its cart favourably — its description is never
an input.

---

## 4. What you get back

| Verdict | What happened | Credential |
|---|---|---|
| `approve` | Cart matched the mandate and passed every rule | Minted, single-use, capped to the exact total |
| `escalate` | Over the auto-approve threshold, low judge confidence, or the judge was unavailable | Not minted — waits in the approval inbox |
| `block` | A rule was violated, or the items don't match the stated intent | **Never requested from Prava** |

Escalations resolve through:

```bash
curl -X POST $WARRANT/api/inbox/<decisionId>/approve -H "x-warrant-token: $WARRANT_OPERATOR_TOKEN" # or /deny
```

The approval re-fetches the same quote and refuses if the hash changed or it expired, claims
the decision atomically (so two approvals can't race), and runs under the same per-mandate
lock as the automatic path.

---

## 5. Evidence

Every decision produces an inspectable receipt:

```bash
curl -H "x-warrant-token: $WARRANT_OPERATOR_TOKEN" $WARRANT/api/decisions/<decisionId>/receipt
curl -H "x-warrant-token: $WARRANT_OPERATOR_TOKEN" "$WARRANT/api/decisions/<decisionId>/receipt?download=1"
```

It contains the mandate that was in force, the exact quote and its hash, every L1 rule hit,
the L2 judge's model/verdict/confidence/rationale, any human resolution, the trust boundary,
and — most importantly:

```json
"credential": {
  "pravaChargeRequested": false,
  "state": "DOES_NOT_EXIST"
}
```

That boolean is the security property. For a blocked cart, Prava was never asked to mint a
card.

Receipts derive this conservatively from `chargeRequestedAt`, written immediately before
invoking the provider so a false value proves execution never began. They derive
`credentialIssued` independently from `credentialIssuedAt`. Ambiguous
timeouts are shown as `OUTCOME_UNKNOWN`, not rewritten as "no money moved."

Interrupted or ambiguous executions keep their quote and budget reserved. Resume them from
a trusted scheduler or operator:

```bash
curl -X POST $WARRANT/api/reconciliation/run -H "x-warrant-token: $WARRANT_OPERATOR_TOKEN"
```

---

## 6. Writing a merchant adapter

Aurora Market (`src/lib/store/**`) is the first adapter and the reference implementation. A
merchant must provide two things:

**a) A quote endpoint** returning an authoritative, immutable quote:

```jsonc
{
  "quoteId": "q_...",
  "merchantId": "aurora",
  "merchantName": "Aurora Market",
  "merchantDomain": "aurora.example",
  "currency": "USD",
  "lines": [
    { "productId": "wave-earbuds-pro", "description": "Wave Earbuds Pro",
      "category": "audio", "unitPriceCents": 14900, "quantity": 1 }
  ],
  "totalCents": 14900,
  "expiresAt": "2026-08-02T19:15:00.000Z",
  "hash": "<sha256 of the canonicalized quote>"
}
```

Requirements that matter:
- **Prices come from the merchant's own catalogue**, never from the caller.
- `category` and `description` must be the merchant's real classification — Accord's rules
  and its intent judge read them, and they are covered by the hash.
- Quotes expire (we use 15 minutes) and are single-use.

**b) A checkout endpoint** that accepts a card and the quote id, and refuses to charge more
than the quote total.

Accord fetches quotes over an **allowlist** of merchant hosts with private/loopback address
ranges blocked (SSRF), and re-verifies the hash on arrival.

---

## 7. What Accord does not do

- It does not defeat a **malicious merchant**. It trusts the merchant's quote API for product
  identity and pricing; it protects against a compromised *agent* and hostile *content*.
- It does not replace fraud scoring, agent identity, or 3-DS. It sits above them and answers
  a different question: *is this the purchase the human authorized?*
- In this build the final acquiring authorization is simulated (see the trust boundary in the
  README). The enforcement claim is proven at the credential-issuance boundary.
