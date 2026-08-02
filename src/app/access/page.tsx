/** Operator token gate, styled as a night-veil outpost of the console. */
export default async function AccessPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;
  // Only a site-relative path survives; the API re-validates before redirecting.
  const destination = next && /^\/(?!\/)/.test(next) ? next : "";
  const action = destination ? `/api/access?next=${encodeURIComponent(destination)}` : "/api/access";

  return (
    <main className="veil flex min-h-screen items-center justify-center px-6 text-warrant-cream">
      <section className="w-full max-w-md rounded-2xl border border-warrant-cream/12 bg-warrant-surface-base/70 p-8 backdrop-blur">
        <p className="mb-2 font-mono text-[10px] uppercase tracking-[0.24em] text-warrant-gold">
          Accord control plane
        </p>
        <h1 className="font-display text-2xl font-bold lowercase tracking-tight">
          operator access
        </h1>
        <p className="mt-2 text-sm leading-6 text-warrant-cream/70">
          The console is the human reviewer&apos;s side of the firewall — approvals and the kill
          switch live here, so it needs the operator token. The agent&apos;s own credential cannot
          open it.
        </p>
        <form action={action} method="post" className="mt-6 space-y-4">
          <label
            className="block font-mono text-[10px] uppercase tracking-[0.24em] text-warrant-cream/60"
            htmlFor="token"
          >
            Operator token
          </label>
          <input
            id="token"
            name="token"
            type="password"
            minLength={32}
            required
            autoComplete="current-password"
            className="w-full rounded-lg border border-warrant-cream/15 bg-black/30 px-3 py-2.5 font-mono text-sm text-warrant-cream outline-none transition-colors focus:border-warrant-gold"
          />
          <button
            type="submit"
            className="w-full rounded-xl bg-warrant-cream px-4 py-2.5 font-display text-[15px] font-bold text-warrant-surface-base transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warrant-gold focus-visible:ring-offset-2 focus-visible:ring-offset-warrant-surface-base"
          >
            Open console
          </button>
        </form>
        <p className="mt-5 border-t border-warrant-cream/10 pt-4 text-[12px] leading-5 text-warrant-cream/55">
          No token? The{" "}
          <a href="/replay" className="text-warrant-gold underline underline-offset-2">
            verified run replay
          </a>{" "}
          is public and needs no credential.
        </p>
      </section>
    </main>
  );
}
