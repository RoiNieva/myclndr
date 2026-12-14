export default function SearchPage() {
  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-medium text-[var(--accent-strong)]">Search</p>
        <h2 className="mt-1 text-3xl font-semibold tracking-tight text-[var(--text)]">Find your plans</h2>
        <p className="mt-2 text-[var(--text-muted)]">Search appointments by title, notes, location, or category.</p>
      </div>

      <section className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-5 shadow-[var(--shadow)]">
        <label className="block text-sm font-medium text-[var(--text)]" htmlFor="search-input">
          Search
        </label>
        <input
          id="search-input"
          type="search"
          placeholder="Search events (coming in Milestone 4)"
          disabled
          className="mt-2 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 py-3 text-sm text-[var(--text)] placeholder:text-[var(--text-muted)] disabled:cursor-not-allowed"
        />
        <p className="mt-4 text-sm text-[var(--text-muted)]">No results yet. Event data will be searchable once local storage is connected.</p>
      </section>
    </div>
  )
}
