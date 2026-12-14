import { useMemo, useState } from 'react'
import { useAppContext } from '@/app/AppContext'
import { formatDisplayDate } from '@/lib/date/utils'

export default function SearchPage() {
  const { events, categories, settings, openEditEvent } = useAppContext()
  const [query, setQuery] = useState('')
  const [categoryId, setCategoryId] = useState('all')

  const results = useMemo(() => {
    const q = query.trim().toLowerCase()
    return events
      .filter((e) => {
        if (categoryId !== 'all' && e.categoryId !== categoryId) return false
        if (!q) return true
        const hay = `${e.title} ${e.description ?? ''} ${e.location ?? ''}`.toLowerCase()
        return hay.includes(q)
      })
      .sort((a, b) => b.start.localeCompare(a.start))
  }, [events, query, categoryId])

  const catName = (id?: string | null) => categories.find((c) => c.id === id)?.name ?? 'None'

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-medium text-[var(--accent-strong)]">Search</p>
        <h2 className="mt-1 text-3xl font-semibold tracking-tight text-[var(--text)]">Find your plans</h2>
        <p className="mt-2 text-[var(--text-muted)]">Search appointments by title, notes, location, or category.</p>
      </div>

      <section className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-5 shadow-[var(--shadow)]">
        <div className="grid gap-4 md:grid-cols-[1fr_220px]">
          <div>
            <label className="block text-sm font-medium text-[var(--text)]" htmlFor="search-input">Search</label>
            <input
              id="search-input"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by title, notes, or location"
              className="mt-2 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 py-3 text-sm text-[var(--text)] placeholder:text-[var(--text-muted)] outline-none focus:border-[var(--accent)]"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-[var(--text)]" htmlFor="search-category">Category</label>
            <select id="search-category" value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className="mt-2 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 py-3 text-sm">
              <option value="all">All categories</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
        </div>

        <div className="mt-5 border-t border-[var(--border)] pt-4">
          <p className="text-sm text-[var(--text-muted)]">{results.length} result{results.length === 1 ? '' : 's'}</p>
          {results.length === 0 ? (
            <p className="mt-4 text-sm text-[var(--text-muted)]">No matching events.</p>
          ) : (
            <ul className="mt-4 space-y-2">
              {results.map((e) => (
                <li key={e.id}>
                  <button type="button" onClick={() => openEditEvent(e)} className="flex w-full items-start justify-between gap-4 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 py-3 text-left hover:bg-[var(--bg-muted)]">
                    <div>
                      <p className="font-medium text-[var(--text)]">{e.title}</p>
                      <p className="mt-1 text-sm text-[var(--text-muted)]">
                        {formatDisplayDate(e.start, settings.timeFormat)}{e.location ? ` · ${e.location}` : ''}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-[var(--bg-muted)] px-2.5 py-1 text-xs text-[var(--text-muted)]">{catName(e.categoryId)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  )
}
