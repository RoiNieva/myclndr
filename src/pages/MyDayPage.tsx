export default function MyDayPage() {
  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-medium text-[var(--accent-strong)]">My Day</p>
        <h2 className="mt-1 text-3xl font-semibold tracking-tight text-[var(--text)]">Today</h2>
        <p className="mt-2 max-w-2xl text-[var(--text-muted)]">
          Your calm daily overview. Events, reminders, and a clear plan for the day will live here.
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <section className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-5 shadow-[var(--shadow)] lg:col-span-2">
          <div className="flex items-center justify-between gap-4">
            <h3 className="text-base font-semibold text-[var(--text)]">Today’s schedule</h3>
            <span className="rounded-full bg-[var(--bg-muted)] px-3 py-1 text-xs text-[var(--text-muted)]">Coming next</span>
          </div>
          <div className="mt-6 rounded-xl border border-dashed border-[var(--border)] bg-[var(--bg)] px-5 py-10 text-center">
            <p className="text-sm font-medium text-[var(--text)]">No plans yet</p>
            <p className="mt-1 text-sm text-[var(--text-muted)]">Add something for today and it will appear here.</p>
          </div>
        </section>

        <section className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-5 shadow-[var(--shadow)]">
          <h3 className="text-base font-semibold text-[var(--text)]">At a glance</h3>
          <ul className="mt-4 space-y-3 text-sm">
            <li className="flex items-center justify-between rounded-xl bg-[var(--bg)] px-3 py-3">
              <span className="text-[var(--text-muted)]">Appointments today</span>
              <span className="font-semibold text-[var(--text)]">0</span>
            </li>
            <li className="flex items-center justify-between rounded-xl bg-[var(--bg)] px-3 py-3">
              <span className="text-[var(--text-muted)]">Reminders</span>
              <span className="font-semibold text-[var(--text)]">0</span>
            </li>
            <li className="flex items-center justify-between rounded-xl bg-[var(--bg)] px-3 py-3">
              <span className="text-[var(--text-muted)]">Voice</span>
              <span className="font-semibold text-[var(--accent-strong)]">Ready for Phase 2</span>
            </li>
          </ul>
        </section>
      </div>
    </div>
  )
}
