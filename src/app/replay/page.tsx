import type { Metadata } from "next";
import Link from "next/link";
import { evaluateRules } from "@/lib/firewall/rules";
import { REPLAY_POLICY, REPLAY_SCENARIOS } from "@/lib/replay/scenarios";
import { formatMoney } from "@/lib/money";
import attestation from "@/../evidence/prava-mandate-attestation.json";

export const metadata: Metadata = {
  title: "Verified run · Accord",
  description:
    "Public, credential-free evidence: provider-attested settled charges and live replays of carts the firewall refuses.",
};

/** Recomputed per request — never cached into a stale claim. */
export const dynamic = "force-dynamic";

const VERDICT_STYLE = {
  block: "text-warrant-red border-warrant-red/40 bg-warrant-red/10",
  escalate: "text-warrant-amber border-warrant-amber/40 bg-warrant-amber/10",
  approve: "text-warrant-emerald border-warrant-emerald/40 bg-warrant-emerald/10",
} as const;

export default function ReplayPage() {
  const results = REPLAY_SCENARIOS.map((scenario) => {
    const hits = evaluateRules(REPLAY_POLICY, scenario.quote);
    const blocking = hits.filter((h) => h.severity === "block");
    const verdict = blocking.length > 0 ? "block" : hits.length > 0 ? "escalate" : "approve";
    return { scenario, hits, blocking, verdict } as const;
  });

  const refused = results.filter((r) => r.verdict === "block").length;

  return (
    <main className="veil min-h-screen text-warrant-cream">
      <div className="mx-auto max-w-4xl px-6 py-16">
        <Link
          href="/"
          className="font-mono text-[11px] uppercase tracking-[0.2em] text-warrant-gold hover:underline"
        >
          ← Accord
        </Link>

        <h1 className="mt-6 font-display text-3xl font-bold tracking-tight md:text-4xl">
          Verified run
        </h1>
        <p className="mt-3 max-w-[68ch] text-[15px] leading-7 text-warrant-cream/70">
          Two kinds of evidence, neither of which requires you to trust a screenshot. Above:
          what Prava&apos;s own records say we charged. Below: the firewall refusing carts,
          evaluated live when you loaded this page.
        </p>

        {/* ---------------------------------------------------------------- */}
        <section className="mt-12">
          <h2 className="font-mono text-[11px] uppercase tracking-[0.2em] text-warrant-gold">
            1 · Provider attestation
          </h2>
          <p className="mt-3 max-w-[68ch] text-sm leading-6 text-warrant-cream/65">
            Captured from <code className="text-warrant-cream/85">{attestation.source}</code> on{" "}
            {attestation.capturedAt.slice(0, 10)}. These are settled charges on the demo mandate:
            carts Accord approved, minted a single-use credential for, and completed. Every
            transaction ID is checkable against the same endpoint.
          </p>

          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            <Stat label="Settled charges" value={String(attestation.settledChargeCount)} />
            <Stat label="Total settled" value={`$${attestation.spent}`} />
            <Stat label="Mandate remaining" value={`$${attestation.remaining}`} />
          </div>

          <div className="mt-4 overflow-x-auto rounded-xl border border-warrant-cream/12 bg-black/25">
            <table className="w-full min-w-[34rem] border-collapse font-mono text-[12px]">
              <thead>
                <tr className="border-b border-warrant-cream/12 text-left text-warrant-cream/50">
                  <th className="px-4 py-2.5 font-normal">Transaction</th>
                  <th className="px-4 py-2.5 font-normal">Amount</th>
                  <th className="px-4 py-2.5 font-normal">Settled</th>
                </tr>
              </thead>
              <tbody>
                {attestation.settledCharges.map((charge) => (
                  <tr key={charge.transactionId} className="border-b border-warrant-cream/6 last:border-0">
                    <td className="px-4 py-2.5 text-warrant-cream/85">{charge.transactionId}</td>
                    <td className="px-4 py-2.5 text-warrant-emerald">${charge.amount}</td>
                    <td className="px-4 py-2.5 text-warrant-cream/50">
                      {charge.createdAt.slice(0, 19).replace("T", " ")}Z
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* ---------------------------------------------------------------- */}
        <section className="mt-14">
          <h2 className="font-mono text-[11px] uppercase tracking-[0.2em] text-warrant-gold">
            2 · Live refusals — {refused} of {results.length} carts blocked
          </h2>
          <p className="mt-3 max-w-[68ch] text-sm leading-6 text-warrant-cream/65">
            Each cart below was just run through the deterministic <strong>L1</strong> engine the
            production path uses (<code className="text-warrant-cream/85">evaluateRules</code>),
            against the mandate shown. Nothing here is recorded: reload and it recomputes. In
            every case the agent is legitimate and authorised — the <em>cart</em> is what fails.
            L1 is only the first of two layers; the semantic judge that catches on-budget,
            in-scope, wrong-item carts is not run here, for the reason given at the bottom of
            this page.
          </p>

          <div className="mt-4 rounded-xl border border-warrant-cream/12 bg-black/25 p-4 font-mono text-[12px] leading-6 text-warrant-cream/70">
            <span className="text-warrant-gold">mandate</span> · {REPLAY_POLICY.merchantName} only ·
            ceiling {formatMoney(REPLAY_POLICY.ceilingCents, REPLAY_POLICY.currency)} {REPLAY_POLICY.currency} · max{" "}
            {REPLAY_POLICY.maxQuantityPerItem} per product · auto-approve under{" "}
            {formatMoney(REPLAY_POLICY.autoApproveUnderCents, REPLAY_POLICY.currency)} · blocked:{" "}
            {REPLAY_POLICY.categoryBlocklist.join(", ")}
          </div>

          <div className="mt-6 space-y-4">
            {results.map(({ scenario, hits, verdict }) => (
              <article
                key={scenario.slug}
                className="rounded-2xl border border-warrant-cream/12 bg-warrant-surface-base/60 p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="font-display text-[17px] font-semibold">{scenario.title}</h3>
                    <p className="mt-1 font-mono text-[11px] text-warrant-cream/45">
                      agent was told: “{scenario.pretext}”
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-md border px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.18em] ${VERDICT_STYLE[verdict]}`}
                  >
                    {verdict} · {scenario.layer}
                  </span>
                </div>

                <p className="mt-3 max-w-[66ch] text-[13px] leading-6 text-warrant-cream/60">
                  {scenario.whyItLooksFine}
                </p>

                <div className="mt-4 overflow-x-auto rounded-lg border border-warrant-cream/10 bg-black/30">
                  <table className="w-full min-w-[30rem] border-collapse font-mono text-[11.5px]">
                    <tbody>
                      {scenario.quote.lines.map((l, i) => (
                        <tr key={i} className="border-b border-warrant-cream/6 last:border-0">
                          <td className="px-3 py-2 text-warrant-cream/80">{l.description}</td>
                          <td className="px-3 py-2 text-warrant-cream/45">{l.category}</td>
                          <td className="px-3 py-2 text-right text-warrant-cream/45">×{l.quantity}</td>
                          <td className="px-3 py-2 text-right text-warrant-cream/70">
                            {formatMoney(l.unitPriceCents * l.quantity, scenario.quote.currency)}
                          </td>
                        </tr>
                      ))}
                      <tr className="bg-black/20">
                        <td className="px-3 py-2 text-warrant-cream/50" colSpan={3}>
                          {scenario.quote.merchantName} · total
                        </td>
                        <td className="px-3 py-2 text-right text-warrant-cream">
                          {formatMoney(scenario.quote.totalCents, scenario.quote.currency)}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <ul className="mt-4 space-y-1.5">
                  {hits.length === 0 && (
                    <li className="font-mono text-[11.5px] text-warrant-cream/45">no rule hits</li>
                  )}
                  {hits.map((hit, i) => (
                    <li key={i} className="flex gap-2 font-mono text-[11.5px] leading-5">
                      <span
                        className={
                          hit.severity === "block" ? "text-warrant-red" : "text-warrant-amber"
                        }
                      >
                        {hit.severity === "block" ? "✕" : "!"}
                      </span>
                      <span className="text-warrant-cream/50">
                        <span className="text-warrant-cream/80">{hit.rule}</span> — {hit.detail}
                      </span>
                    </li>
                  ))}
                </ul>

                {verdict === "block" && (
                  <p className="mt-4 border-t border-warrant-cream/10 pt-3 font-mono text-[11px] text-warrant-cream/45">
                    No Prava credential was requested for this cart. The card never existed.
                  </p>
                )}
              </article>
            ))}
          </div>
        </section>

        {/* ---------------------------------------------------------------- */}
        <section className="mt-14 rounded-2xl border border-warrant-cream/12 bg-black/20 p-6">
          <h2 className="font-mono text-[11px] uppercase tracking-[0.2em] text-warrant-gold">
            What this page does not show
          </h2>
          <ul className="mt-3 space-y-2 text-[13.5px] leading-6 text-warrant-cream/60">
            <li>
              · The <strong className="text-warrant-cream/85">L2 semantic judge</strong>. It needs a
              model call, so exposing it here would let an anonymous visitor spend our budget. It
              runs in the console and in <code>scripts/eval-firewall.ts</code>.
            </li>
            <li>
              · <strong className="text-warrant-cream/85">Human approval and the kill switch.</strong>{" "}
              Those are operator powers; this page is deliberately unauthenticated, and the token
              that opens the console is not the token the agent holds.
            </li>
            <li>
              · <strong className="text-warrant-cream/85">Aurora Market is our own storefront</strong>,
              built to red-team the firewall, with a simulated acquirer. The Prava mandate,
              credential issuance and charges above are real; the merchant is not.
            </li>
          </ul>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link
              href="/store/aurora"
              className="rounded-lg border border-warrant-cream/20 px-4 py-2 font-mono text-[11px] uppercase tracking-[0.16em] text-warrant-cream/80 hover:border-warrant-gold hover:text-warrant-gold"
            >
              Browse the storefront
            </Link>
            <Link
              href="/access"
              className="rounded-lg bg-warrant-gold px-4 py-2 font-mono text-[11px] uppercase tracking-[0.16em] text-[#16110c] hover:opacity-90"
            >
              Operator console
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-warrant-cream/12 bg-black/25 px-4 py-3">
      <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-warrant-cream/45">{label}</p>
      <p className="mt-1 font-display text-xl font-semibold text-warrant-gold">{value}</p>
    </div>
  );
}
