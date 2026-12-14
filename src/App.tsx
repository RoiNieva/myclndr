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
              <p className="text-sm font-medium text-[var(--text)]">Local-first</p>
              <p className="mt-1 text-xs leading-5 text-[var(--text-muted)]">
                Your plans stay on this device. Sync and stronger key management come in a later phase.
              </p>
            </div>
          </aside>

          <div className="flex min-w-0 flex-1 flex-col">
            <header className="sticky top-0 z-10 border-b border-[var(--border)] bg-[color-mix(in_srgb,var(--bg)_90%,white)] px-4 py-4 backdrop-blur md:px-8">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold tracking-[0.18em] text-[var(--accent-strong)] uppercase md:hidden">MyClndr</p>
                  <p className="text-sm text-[var(--text-muted)]">{pageTitle === 'My Day' ? 'Plan with clarity, one day at a time.' : pageTitle}</p>
                </div>
                <div className="flex items-center gap-2">
                  {!isStandalone && installPrompt && (
                    <button
                      type="button"
                      onClick={handleInstall}
                      className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3 py-2.5 text-sm font-medium text-[var(--text)] hover:bg-[var(--bg-muted)]"
                    >
                      Install
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => openNewEvent()}
                    className="rounded-xl bg-[var(--accent-strong)] px-4 py-2.5 text-sm font-medium text-white shadow-[var(--shadow)] transition-opacity hover:opacity-95"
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
