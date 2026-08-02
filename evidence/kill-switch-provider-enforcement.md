# Kill switch: provider-side enforcement

Captured 2026-08-02 with `pnpm tsx --env-file=.env.local scripts/prove-kill-switch.ts`.

## Why this evidence exists

Warrant refuses a paused intent locally, before it calls Prava. That is the right behaviour
— there is no reason to ask a provider for a credential you already know you must not use —
but it means the product demo shows *Warrant's* refusal, never the provider's. "Pausing
stops the provider" would therefore be an unproven claim from the demo alone.

So this probe bypasses Warrant completely and talks to Prava directly.

## Result

```
mandate status after pause:  paused / paused
mandate status after resume: active / available

active-before  status=failed code=FETCH_AGENTIC_CREDS_ERROR
               Visa 400 — Fetching cryptogram failed
paused         threw="Mandate is paused"
active-after   status=failed code=FETCH_AGENTIC_CREDS_ERROR
               Visa 400 — Fetching cryptogram failed

✓ PROVIDER-SIDE ENFORCEMENT OBSERVED
```

The Prava sandbox was independently degraded during this window (credential minting was
returning `FETCH_AGENTIC_CREDS_ERROR` for every charge, provider-side, for over two hours).
That turned out to make the result *cleaner* rather than weaker: the paused response is a
different rejection from a different layer, returned in place of the error that appears on
both sides of it. The mandate was resumed and verified healthy immediately afterwards.

## What this does and does not establish

- **Does**: pausing the mandate through Warrant's kill switch pauses the mandate at Prava,
  and Prava then refuses new charges on it by itself, with no Warrant in the request path.
- **Does not**: prove anything about credentials already minted. A single-use credential
  issued before the pause is not demonstrated to be revoked, and we do not claim it is.
  Pause blocks *new* issuance.
