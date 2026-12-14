import { NavLink, Outlet } from 'react-router-dom'

const navItems = [
  { to: '/', label: 'My Day' },
  { to: '/calendar/day', label: 'Day' },
  { to: '/calendar/week', label: 'Week' },
  { to: '/calendar/month', label: 'Month' },
  { to: '/calendar/year', label: 'Year' },
  { to: '/search', label: 'Search' },
  { to: '/settings', label: 'Settings' },
]

export default function App() {
  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <div className="mx-auto flex min-h-screen max-w-[1600px]">
        <aside className="hidden w-64 shrink-0 border-r border-[var(--border)] bg-[var(--bg-elevated)] px-5 py-6 md:flex md:flex-col">
          <div className="mb-8">
            <p className="text-xs font-semibold tracking-[0.2em] text-[var(--accent-strong)] uppercase">Personal planner</p>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight text-[var(--text)]">MyClndr</h1>
            <p className="mt-2 text-sm text-[var(--text-muted)]">A calm space for your day.</p>
          </div>

          <nav className="flex flex-col gap-1" aria-label="Main navigation">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `rounded-xl px-3 py-2.5 text-sm transition-colors ${
                    isActive
                      ? 'bg-[var(--bg-muted)] font-medium text-[var(--text)]'
                      : 'text-[var(--text-muted)] hover:bg-[var(--bg-muted)] hover:text-[var(--text)]'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="mt-auto rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-4">
            <p className="text-sm font-medium text-[var(--text)]">Local-first MVP</p>
            <p className="mt-1 text-xs leading-5 text-[var(--text-muted)]">
              Your plans stay on this device for now. Sync comes later.
            </p>
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-10 border-b border-[var(--border)] bg-[color:color-mix(in_srgb,var(--bg)_88%,white)]/90 px-4 py-4 backdrop-blur md:px-8">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold tracking-[0.18em] text-[var(--accent-strong)] uppercase md:hidden">MyClndr</p>
                <p className="text-sm text-[var(--text-muted)]">Plan with clarity, one day at a time.</p>
              </div>
              <button
                type="button"
                className="rounded-xl bg-[var(--accent-strong)] px-4 py-2.5 text-sm font-medium text-white shadow-[var(--shadow)] transition-opacity hover:opacity-95"
                aria-label="Add event (coming soon)"
              >
                + Add
              </button>
            </div>

            <nav className="mt-4 flex gap-2 overflow-x-auto md:hidden" aria-label="Main navigation mobile">
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  className={({ isActive }) =>
                    `whitespace-nowrap rounded-full px-3 py-1.5 text-sm ${
                      isActive
                        ? 'bg-[var(--accent-strong)] text-white'
                        : 'bg-[var(--bg-elevated)] text-[var(--text-muted)] border border-[var(--border)]'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
            </nav>
          </header>

          <main className="flex-1 px-4 py-6 md:px-8 md:py-8">
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  )
}
