import attestation from "@/../evidence/prava-mandate-attestation.json";

/**
 * Settled charges as Prava records them.
 *
 * The local ledger is demo state and gets reset; the provider's mandate record is not ours
 * to rewrite, which makes it the better witness for "money actually moved". Shown beside
 * the local rows rather than merged into them, because these are two different sources and
 * pretending otherwise would be the exact dishonesty this console exists to avoid.
 */
export function ProviderAttestation() {
  return (
    <section className="rounded-xl border border-warrant-gold-border bg-warrant-surface-panel">
      <header className="flex flex-wrap items-baseline justify-between gap-2 border-b border-warrant-border px-4 py-3">
        <div>
          <h3 className="font-mono text-[11px] uppercase tracking-[0.18em] text-warrant-gold">
            Settled at Prava · provider record
          </h3>
          <p className="mt-1 text-[12px] leading-5 text-warrant-text-tertiary">
            Read back from <code>{attestation.source}</code> on {attestation.capturedAt.slice(0, 10)}.
            Not from this database — these survive a reset because we cannot edit them.
          </p>
        </div>
        <p className="font-display text-lg font-semibold text-warrant-gold">
          ${attestation.spent}{" "}
          <span className="font-mono text-[11px] font-normal text-warrant-text-tertiary">
            of ${attestation.approvedAmount} authorized
          </span>
        </p>
      </header>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[32rem] border-collapse font-mono text-[12px]">
          <thead>
            <tr className="text-left text-warrant-text-tertiary">
              <th className="px-4 py-2 font-normal">Prava transaction</th>
              <th className="px-4 py-2 font-normal">Amount</th>
              <th className="px-4 py-2 font-normal">Settled</th>
            </tr>
          </thead>
          <tbody>
            {attestation.settledCharges.map((charge) => (
              <tr key={charge.transactionId} className="border-t border-warrant-border">
                <td className="px-4 py-2 text-warrant-text-secondary">{charge.transactionId}</td>
                <td className="px-4 py-2 text-warrant-emerald">${charge.amount}</td>
                <td className="px-4 py-2 text-warrant-text-tertiary">
                  {charge.createdAt.slice(0, 16).replace("T", " ")}Z
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
