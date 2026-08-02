# Over-cap charge: provider-side refusal

Captured 2026-08-02 with `pnpm tsx --env-file=.env.local scripts/prove-overcap.ts`.

## Why this evidence exists

Warrant's L1 `over_ceiling` rule blocks an over-budget cart long before a credential is
requested, so in normal operation the provider is never asked. "Prava enforces the cap too"
would therefore be an untested claim from the product alone. This probe bypasses Warrant and
charges the mandate directly for more than it has left.

## Result

```
mandate  mdt_01KZ18WP7K3H486F7VS5PZ66GH
approved 2000.00 · spent 985.00 · remaining 1015.00

over-cap $1515.00  (remaining + $500)
  status=failed  code=DECLINED
  Visa did not return COMPLETED (status DECLINED):
  Total amount 2500.00 exceeds threshold 2000.00
  visaCorrelationId=1785694313_624_1583672417_-687d649f5x24_VDP_WS

✓ refused
```

The threshold is evaluated cumulatively: $985 already settled plus this $1,515 request is
$2,500 against a $2,000 mandate.

## Why this run is trustworthy despite the sandbox outage

Credential minting was independently degraded at the time — every ordinary charge was
returning `FETCH_AGENTIC_CREDS_ERROR — Visa 400, Fetching cryptogram failed`. This request
returned something else entirely: a `DECLINED` naming the amount and the threshold, with a
Visa correlation id. The cap is therefore evaluated *before* credential minting, and this
refusal is not the outage wearing a different hat.

## What this establishes

- **Does**: the mandate's amount ceiling is enforced by Visa/Prava independently of Warrant,
  cumulatively across charges.
- **Does not**: say anything about category, quantity or merchant scope. Those are Warrant's
  rules and have no provider-side counterpart — which is the whole reason L1 exists.
