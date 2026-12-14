import { useMemo, useState } from 'react'
import { isSameDay, parseISO } from 'date-fns'
import { useAppContext } from '@/app/AppContext'
import { formatDayHeading, formatDisplayTime } from '@/lib/date/utils'
import { buildDaySummary, isSpeechSupported, speak, stopSpeaking } from '@/lib/voice/tts'

export default function MyDayPage() {
  const { events, categories, settings, openNewEvent, openEditEvent } = useAppContext()
  const today = new Date()
  const [voiceMessage, setVoiceMessage] = useState<string | null>(null)

  function handleReadDay() {
    if (!isSpeechSupported()) {
      setVoiceMessage('Voice is not supported in this browser.')
      return
    }
    if (!settings.voice.enabled) {
      setVoiceMessage('Voice is turned off in Settings.')
      return
    }
    const summary = buildDaySummary(events, settings.timeFormat, today)
    const ok = speak(summary, settings.voice)
    setVoiceMessage(ok ? 'Reading your schedule...' : 'Could not start voice playback.')
  }

  const todaysEvents = useMemo(() => {
    return events
      .filter((e) => isSameDay(parseISO(e.start), today) && e.status !== 'cancelled')
      .sort((a, b) => a.start.localeCompare(b.start))
  }, [events, today])

  const upcoming = useMemo(() => {
    const now = new Date().toISOString()
    return events
      .filter((e) => e.start >= now && e.status === 'scheduled')
      .sort((a, b) => a.start.localeCompare(b.start))
      .slice(0, 5)
  }, [events])

  const catName = (id?: string | null) => categories.find((c) => c.id === id)?.name ?? 'Personal'
  const catColor = (id?: string | null) => categories.find((c) => c.id === id)?.color ?? 'var(--accent)'

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-[var(--accent-strong)]">My Day</p>
          <h2 className="mt-1 text-3xl font-semibold tracking-tight text-[var(--text)]">{formatDayHeading(today)}</h2>
          <p className="mt-2 max-w-2xl text-[var(--text-muted)]">
            A calm view of what matters today. Add plans, keep track, and stay on time.
          </p>
          {settings.displayName ? <p className="mt-2 text-sm text-[var(--text-muted)]">Welcome back, {settings.displayName}.</p> : null}
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleReadDay}
            className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-4 py-2.5 text-sm font-medium text-[var(--text)] hover:bg-[var(--bg-muted)]"
          >
            🔊 Read my day
          </button>
          <button
            type="button"
            onClick={() => { stopSpeaking(); setVoiceMessage('Stopped.'); }}
            className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3 py-2.5 text-sm text-[var(--text-muted)] hover:bg-[var(--bg-muted)]"
            aria-label="Stop voice"
            title="Stop voice"
          >
            Stop
          </button>
          <button
            type="button"
            onClick={() => openNewEvent()}
            className="rounded-xl bg-[var(--accent-strong)] px-4 py-2.5 text-sm font-medium text-white hover:opacity-95"
          >
            + Add plan
          </button>
        </div>
      </div>

      {voiceMessage && <p className="rounded-xl bg-[var(--bg-muted)] px-4 py-2 text-sm text-[var(--text-muted)]">{voiceMessage}</p>}

      <div className="grid gap-4 lg:grid-cols-3">
        <section className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-5 shadow-[var(--shadow)] lg:col-span-2">
          <div className="flex items-center justify-between gap-4">
            <h3 className="text-base font-semibold text-[var(--text)]">Today’s schedule</h3>
            <span className="rounded-full bg-[var(--bg-muted)] px-3 py-1 text-xs text-[var(--text-muted)]">
              {todaysEvents.length} {todaysEvents.length === 1 ? 'item' : 'items'}
            </span>
          </div>

          {todaysEvents.length === 0 ? (
            <div className="mt-6 rounded-xl border border-dashed border-[var(--border)] bg-[var(--bg)] px-5 py-10 text-center">
              <p className="text-sm font-medium text-[var(--text)]">No plans yet</p>
              <p className="mt-1 text-sm text-[var(--text-muted)]">Add something for today and it will appear here.</p>
              <button type="button" onClick={() => openNewEvent()} className="mt-4 rounded-xl bg-[var(--accent-strong)] px-4 py-2 text-sm font-medium text-white">
                Add your first plan
              </button>
            </div>
          ) : (
            <ul className="mt-5 space-y-3">
              {todaysEvents.map((event) => (
                <li key={event.id}>
                  <button
                    type="button"
                    onClick={() => openEditEvent(event)}
                    className="flex w-full items-start gap-3 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 py-3 text-left hover:bg-[var(--bg-muted)]"
                  >
                    <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: catColor(event.categoryId) }} />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <p className="font-medium text-[var(--text)]">{event.title}</p>
                        <span className="text-xs text-[var(--text-muted)]">{catName(event.categoryId)}</span>
                        {event.status !== 'scheduled' && (
                          <span className="rounded-full bg-[var(--bg-muted)] px-2 py-0.5 text-[11px] text-[var(--text-muted)]">{event.status}</span>
                        )}
                      </div>
                      <p className="mt-1 text-sm text-[var(--text-muted)]">
                        {event.allDay ? 'All day' : `${formatDisplayTime(event.start, settings.timeFormat)} – ${formatDisplayTime(event.end, settings.timeFormat)}`}
                        {event.location ? ` · ${event.location}` : ''}
                      </p>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-5 shadow-[var(--shadow)]">
          <h3 className="text-base font-semibold text-[var(--text)]">At a glance</h3>
          <ul className="mt-4 space-y-3 text-sm">
            <li className="flex items-center justify-between rounded-xl bg-[var(--bg)] px-3 py-3">
              <span className="text-[var(--text-muted)]">Appointments today</span>
              <span className="font-semibold text-[var(--text)]">{todaysEvents.length}</span>
            </li>
            <li className="flex items-center justify-between rounded-xl bg-[var(--bg)] px-3 py-3">
              <span className="text-[var(--text-muted)]">Upcoming total</span>
              <span className="font-semibold text-[var(--text)]">{events.filter((e) => e.status === 'scheduled').length}</span>
            </li>
            <li className="flex items-center justify-between rounded-xl bg-[var(--bg)] px-3 py-3">
              <span className="text-[var(--text-muted)]">Voice</span>
              <span className="font-semibold text-[var(--accent-strong)]">{settings.voice.enabled ? 'On' : 'Off'}</span>
            </li>
          </ul>

          <h4 className="mt-6 text-sm font-semibold text-[var(--text)]">Coming up</h4>
          {upcoming.length === 0 ? (
            <p className="mt-2 text-sm text-[var(--text-muted)]">Nothing scheduled yet.</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {upcoming.map((event) => (
                <li key={event.id}>
                  <button type="button" onClick={() => openEditEvent(event)} className="w-full rounded-lg px-2 py-2 text-left hover:bg-[var(--bg-muted)]">
                    <p className="truncate text-sm font-medium text-[var(--text)]">{event.title}</p>
                    <p className="text-xs text-[var(--text-muted)]">
                      {new Date(event.start).toLocaleDateString([], { month: 'short', day: 'numeric' })} · {formatDisplayTime(event.start, settings.timeFormat)}
                    </p>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  )
}
