import { useEffect, useMemo, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, ensureDbReady } from '@/lib/db/database'
import { createEvent, deleteEvent, updateEvent } from '@/lib/db/events'
import { AppContext } from '@/app/AppContext'
import EventFormModal from '@/features/events/EventFormModal'
import ReminderCenter from '@/features/reminders/ReminderCenter'
import { getDefaultSettings, makeDefaultEventTimes } from '@/lib/date/utils'
import { speak } from '@/lib/voice/tts'
import { findConflicts } from '@/lib/date/conflicts'
import type { EventDraft, EventItem } from '@/types'

const navItems = [
  { to: '/', label: 'My Day' },
  { to: '/calendar/day', label: 'Day' },
  { to: '/calendar/week', label: 'Week' },
  { to: '/calendar/month', label: 'Month' },
  { to: '/calendar/year', label: 'Year' },
  { to: '/search', label: 'Search' },
  { to: '/settings', label: 'Settings' },
]

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>
}

export default function App() {
  const location = useLocation()
  const [ready, setReady] = useState(false)
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<EventItem | null>(null)
  const [draftDefaults, setDraftDefaults] = useState<{ start: string; end: string } | null>(null)
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null)
  const [isStandalone, setIsStandalone] = useState(false)

  useEffect(() => {
    const mq = window.matchMedia('(display-mode: standalone)')
    const update = () => setIsStandalone(mq.matches || (navigator as unknown as { standalone?: boolean }).standalone === true)
    update()
    mq.addEventListener?.('change', update)
    const onBeforeInstall = (e: Event) => { e.preventDefault(); setInstallPrompt(e as BeforeInstallPromptEvent) }
    const onInstalled = () => { setInstallPrompt(null); setIsStandalone(true) }
    window.addEventListener('beforeinstallprompt', onBeforeInstall)
    window.addEventListener('appinstalled', onInstalled)
    return () => {
      mq.removeEventListener?.('change', update)
      window.removeEventListener('beforeinstallprompt', onBeforeInstall)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [])

  async function handleInstall() {
    if (!installPrompt) return
    await installPrompt.prompt()
    try { await installPrompt.userChoice } finally { setInstallPrompt(null) }
  }

  useEffect(() => {
    void ensureDbReady().then(() => setReady(true))
  }, [])

  const settingsRaw = useLiveQuery(() => db.settings.get('app_settings'))
  const categories = useLiveQuery(() => db.categories.orderBy('name').toArray(), [], [])
  const events = useLiveQuery(() => db.events.orderBy('start').toArray(), [], [])
  const settings = settingsRaw ?? getDefaultSettings()

  const openNewEvent = (defaults?: Partial<{ start: string; end: string }>) => {
    setEditing(null)
    if (defaults?.start && defaults?.end) {
      setDraftDefaults({ start: defaults.start, end: defaults.end })
    } else {
      const { start, end } = makeDefaultEventTimes(new Date(), settings.defaultEventDurationMinutes)
      setDraftDefaults({ start: start.toISOString(), end: end.toISOString() })
    }
    setModalOpen(true)
  }

  const openEditEvent = (event: EventItem) => {
    setEditing(event)
    setDraftDefaults(null)
    setModalOpen(true)
  }

  async function handleSave(draft: EventDraft): Promise<boolean | void> {
    const conflicts = findConflicts(draft, events, editing?.id)
    if (conflicts.length > 0) {
      const names = conflicts.slice(0, 2).map((c) => c.title).join(', ')
      const msg = conflicts.length === 1
        ? `Warning: this schedule conflicts with ${names}.`
        : `Warning: this schedule conflicts with ${names}${conflicts.length > 2 ? ' and others' : ''}.`
      if (settings.voice.enabled) speak(msg, settings.voice)
      const ok = window.confirm(`${msg}

Do you still want to save it?`)
      if (!ok) return false
    }

    if (editing) {
      await updateEvent(editing.id, draft)
    } else {
      await createEvent(draft)
    }
  }

  async function handleDelete() {
    if (editing) {
      await deleteEvent(editing.id)
    }
  }

  const pageTitle = useMemo(() => {
    if (location.pathname === '/') return 'My Day'
    if (location.pathname.startsWith('/calendar/day')) return 'Day'
    if (location.pathname.startsWith('/calendar/week')) return 'Week'
    if (location.pathname.startsWith('/calendar/month')) return 'Month'
    if (location.pathname.startsWith('/calendar/year')) return 'Year'
    if (location.pathname.startsWith('/search')) return 'Search'
    if (location.pathname.startsWith('/settings')) return 'Settings'
    return 'MyClndr'
  }, [location.pathname])

  const contextValue = useMemo(
    () => ({ settings, categories, events, openNewEvent, openEditEvent, refreshTick: 0 }),
    [settings, categories, events],
  )

  if (!ready) {
    return <div className="grid min-h-screen place-items-center bg-[var(--bg)] text-[var(--text-muted)]">Loading MyClndr...</div>
  }

  return (
    <AppContext.Provider value={contextValue}>
      <div className="min-h-screen text-[var(--text)]">
        <div className="mx-auto flex min-h-screen max-w-[1600px]">
          <aside className="hidden w-72 shrink-0 border-r border-[var(--border)] bg-[linear-gradient(180deg,#ffffff_0%,#f3f9fc_100%)] px-5 py-6 md:flex md:flex-col">
            <div className="mb-8 rounded-2xl border border-[color-mix(in_srgb,var(--accent-blue)_20%,white)] bg-white/80 p-4 shadow-[var(--shadow)]">
              <span className="pill-label">Personal planner</span>
              <h1 className="mt-3 text-2xl font-semibold tracking-tight text-[var(--text)]">MyClndr</h1>
              <p className="mt-2 text-sm text-[var(--text-muted)]">A calm space for your day, with a gentle touch of blue.</p>
            </div>

            <nav className="flex flex-col gap-1.5" aria-label="Main navigation">
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  className={({ isActive }) =>
                    `nav-link rounded-xl px-3 py-2.5 text-sm ${
                      isActive
                        ? 'bg-[var(--accent-blue-soft)] font-semibold text-[var(--accent-blue-strong)] shadow-[inset_0_0_0_1px_rgba(126,182,218,0.35)]'
                        : 'text-[var(--text-muted)] hover:bg-white hover:text-[var(--text)] hover:shadow-[var(--shadow)]'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <span data-active={isActive} className="flex items-center gap-2">
                      <span className={`h-1.5 w-1.5 rounded-full ${isActive ? 'bg-[var(--accent-blue)]' : 'bg-transparent'}`} />
                      {item.label}
                    </span>
                  )}
                </NavLink>
              ))}
            </nav>

            <div className="mt-auto rounded-2xl border border-[color-mix(in_srgb,var(--accent-blue)_18%,white)] bg-[linear-gradient(135deg,#f4faff_0%,#ffffff_100%)] p-4 shadow-[var(--shadow)]">
              <p className="text-sm font-medium text-[var(--text)]">Local-first</p>
              <p className="mt-1 text-xs leading-5 text-[var(--text-muted)]">
                Your plans stay on this device. Sync and stronger key management come in a later phase.
              </p>
            </div>
          </aside>

          <div className="flex min-w-0 flex-1 flex-col">
            <header className="sticky top-0 z-10 border-b border-[var(--border)] bg-[linear-gradient(90deg,rgba(236,246,252,0.92)_0%,rgba(250,252,252,0.92)_55%,rgba(255,255,255,0.92)_100%)] px-4 py-4 backdrop-blur md:px-8">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold tracking-[0.18em] text-[var(--accent-blue-strong)] uppercase md:hidden">MyClndr</p>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="pill-label hidden sm:inline-flex">{pageTitle}</span>
                    <p className="text-sm text-[var(--text-muted)]">{pageTitle === 'My Day' ? 'Plan with clarity, one day at a time.' : 'Stay organized with a calm, clear view.'}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {!isStandalone && installPrompt && (
                    <button
                      type="button"
                      onClick={handleInstall}
                      className="rounded-xl border border-[color-mix(in_srgb,var(--accent-blue)_30%,white)] bg-white px-3 py-2.5 text-sm font-medium text-[var(--accent-blue-strong)] shadow-[var(--shadow)] hover:bg-[var(--accent-blue-soft)]"
                    >
                      Install
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => openNewEvent()}
                    className="rounded-xl bg-[linear-gradient(135deg,var(--accent-strong)_0%,#6f8f74_100%)] px-4 py-2.5 text-sm font-medium text-white shadow-[var(--shadow)] hover:shadow-[var(--shadow-hover)]"
                  >
                    + Add
                  </button>
                </div>
              </div>

              <nav className="mt-4 flex gap-2 overflow-x-auto md:hidden" aria-label="Main navigation mobile">
                {navItems.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === '/'}
                    className={({ isActive }) =>
                      `whitespace-nowrap rounded-full px-3 py-1.5 text-sm shadow-[var(--shadow)] ${
                        isActive
                          ? 'bg-[var(--accent-blue)] text-white'
                          : 'bg-white text-[var(--text-muted)] border border-[var(--border)] hover:bg-[var(--accent-blue-soft)] hover:text-[var(--accent-blue-strong)]'
                      }`
                    }
                  >
                    {item.label}
                  </NavLink>
                ))}
              </nav>
            </header>

            <main className="flex-1 px-4 py-6 md:px-8 md:py-8">
              <div className="soft-appear">
                <Outlet />
              </div>
            </main>
          </div>
        </div>
      </div>

      <EventFormModal
        open={modalOpen}
        categories={categories}
        initial={editing}
        initialStart={draftDefaults?.start}
        initialEnd={draftDefaults?.end}
        defaultDurationMinutes={settings.defaultEventDurationMinutes}
        defaultReminderMinutes={settings.defaultReminderMinutes}
        onClose={() => { setModalOpen(false); setEditing(null); setDraftDefaults(null) }}
        onSave={handleSave}
        onDelete={editing ? handleDelete : undefined}
      />

      <ReminderCenter />
    </AppContext.Provider>
  )
}
