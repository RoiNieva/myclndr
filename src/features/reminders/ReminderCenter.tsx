import { useEffect, useRef, useState } from 'react'
import { useAppContext } from '@/app/AppContext'
import { getDueReminders, markReminderFired, showBrowserNotification, syncRecurringReminders } from '@/lib/notifications/reminders'
import { buildReminderMessage, speak } from '@/lib/voice/tts'
import { formatDisplayTime } from '@/lib/date/utils'

interface Notice {
  id: string
  title: string
  body: string
}

export default function ReminderCenter() {
  const { settings } = useAppContext()
  const [notices, setNotices] = useState<Notice[]>([])
  const checkingRef = useRef(false)

  useEffect(() => {
    let mounted = true

    async function check() {
      if (checkingRef.current) return
      checkingRef.current = true
      try {
        // keep recurring reminders scheduled (repairs missed/after-fire gaps)
        await syncRecurringReminders(new Date())
        const due = await getDueReminders(new Date())
        if (!mounted || due.length === 0) return

        for (const { reminder, event } of due) {
          const body = buildReminderMessage(event.title, reminder.minutesBefore)
          const title = 'MyClndr reminder'

          // In-app notice (always)
          setNotices((prev) => [{ id: reminder.id, title: event.title, body }, ...prev].slice(0, 5))

          // Browser notification (if enabled + permitted)
          if (settings.notificationsEnabled) {
            await showBrowserNotification(title, body)
          }

          // Voice (only when app is active; respects setting)
          if (settings.voice.enabled && settings.voice.autoSpeakReminders) {
            speak(body, settings.voice)
          }

          await markReminderFired(reminder.id)

          // Also include time context in notice text via console-friendly detail; no-op for UI
          void formatDisplayTime(event.start, settings.timeFormat)
        }
      } finally {
        checkingRef.current = false
      }
    }

    // Check soon after load, then every 30s (MVP in-app scheduler)
    void check()
    const interval = window.setInterval(() => { void check() }, 30_000)
    return () => { mounted = false; window.clearInterval(interval) }
  }, [settings.notificationsEnabled, settings.voice, settings.timeFormat])

  if (notices.length === 0) return null

  return (
    <div className="pointer-events-none fixed right-4 bottom-4 z-50 flex w-[min(360px,calc(100vw-2rem))] flex-col gap-2">
      {notices.map((n) => (
        <div key={n.id} className="pointer-events-auto soft-appear rounded-2xl border border-[color-mix(in_srgb,var(--accent-blue)_20%,white)] bg-[linear-gradient(180deg,#ffffff_0%,#f3f9fc_100%)] p-4 shadow-[var(--shadow-hover)]">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="inline-flex rounded-full bg-[var(--accent-blue-soft)] px-2 py-0.5 text-[10px] font-semibold tracking-[0.12em] text-[var(--accent-blue-strong)] uppercase">Reminder</p>
              <p className="mt-2 text-sm font-semibold text-[var(--text)]">{n.title}</p>
              <p className="mt-1 text-sm text-[var(--text-muted)]">{n.body}</p>
            </div>
            <button
              type="button"
              onClick={() => setNotices((prev) => prev.filter((x) => x.id !== n.id))}
              className="rounded-md px-2 py-1 text-xs text-[var(--text-muted)] hover:bg-white"
              aria-label="Dismiss reminder"
            >
              Dismiss
            </button>
          </div>
        </div>
      ))}
    </div>
  )
}
