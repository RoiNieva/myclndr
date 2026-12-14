export default function SettingsPage() {
  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-medium text-[var(--accent-strong)]">Settings</p>
        <h2 className="mt-1 text-3xl font-semibold tracking-tight text-[var(--text)]">Make it yours</h2>
        <p className="mt-2 text-[var(--text-muted)]">Personalization, reminders, and voice settings will be configured here.</p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-5 shadow-[var(--shadow)]">
          <h3 className="text-base font-semibold text-[var(--text)]">Personalization</h3>
          <div className="mt-4 space-y-3 text-sm text-[var(--text-muted)]">
            <p className="rounded-xl bg-[var(--bg)] px-3 py-3">Theme, time format, week start, and working hours.</p>
          </div>
        </section>
        <section className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-5 shadow-[var(--shadow)]">
          <h3 className="text-base font-semibold text-[var(--text)]">Reminders &amp; voice</h3>
          <div className="mt-4 space-y-3 text-sm text-[var(--text-muted)]">
            <p className="rounded-xl bg-[var(--bg)] px-3 py-3">Default reminders, notifications, and text-to-speech preferences.</p>
          </div>
        </section>
      </div>

      <section className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-5 shadow-[var(--shadow)]">
        <h3 className="text-base font-semibold text-[var(--text)]">Security baseline</h3>
        <p className="mt-2 text-sm leading-6 text-[var(--text-muted)]">
          MyClndr follows a NIST PQC-first policy: use NIST-approved PQC (FIPS 203 ML-KEM, FIPS 204 ML-DSA, FIPS 205 SLH-DSA)
          for public-key/key-establishment/signature needs where applicable, no custom crypto, and no legacy/weak cryptography.
          MVP is local-first and uses platform/browser TLS for transport.
        </p>
      </section>
    </div>
  )
}
