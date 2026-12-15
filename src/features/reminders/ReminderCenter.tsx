import { useEffect, useRef, useState } from 'react'
import { useAppContext } from '@/app/AppContext'
import { getDueReminders, markReminderFired, showBrowserNotification, snoozeReminder, syncRecurringReminders } from '@/lib/notifications/reminders'
import { buildReminderMessage, speak } from '@/lib/voice/tts'
import { formatDisplayTime } from '@/lib/date/utils'

interface Notice {
  reminderId: string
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
        await syncRecurringReminders(new Date())
        const due = await getDueReminders(new Date())
        if (!mounted || due.length === 0) return

        for (const { reminder, event } of due) {
          const body = buildReminderMessage(event.title, reminder.minutesBefore)
          const title = 'MyClndr reminder'

          setNotices((prev) => [{ reminderId: reminder.id, title: event.title, body }, ...prev].slice(0, 5))

          if (settings.notificationsEnabled) {
            await showBrowserNotification(title, body)
          }
          if (settings.voice.enabled && settings.voice.autoSpeakReminders) {
            speak(body, settings.voice)
          }
          await markReminderFired(reminder.id)
          void formatDisplayTime(event.start, settings.timeFormat)
        }
      } finally {
        checkingRef.current = false
      }
    }

    void check()
    const interval = window.setInterval(() => { void check() }, 30_000)
    return () => { mounted = false; window.clearInterval(interval) }
  }, [settings.notificationsEnabled, settings.voice, settings.timeFormat])

  function handleDismiss(reminderId: string) {
    // Reminder was already marked fired when shown; dismiss only hides the toast.
    setNotices((prev) => prev.filter((x) => x.reminderId !== reminderId))
  }

  async function handleSnooze(reminderId: string, minutes: number) {
    setNotices((prev) => prev.filter((x) => x.reminderId !== reminderId))
    await snoozeReminder(reminderId, minutes).catch(() => {})
  }

  if (notices.length === 0) return null

  return (
    <div className="pointer-events-none fixed right-4 bottom-4 z-50 flex w-[min(360px,calc(100vw-2rem))] flex-col gap-2">
      {notices.map((n) => (
        <div key={n.reminderId} className="pointer-events-auto soft-appear rounded-2xl border border-[color-mix(in_srgb,var(--accent-blue)_20%,white)] bg-[linear-gradient(180deg,#ffffff_0%,#f3f9fc_100%)] p-4 shadow-[var(--shadow-hover)]">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="inline-flex rounded-full bg-[var(--accent-blue-soft)] px-2 py-0.5 text-[10px] font-semibold tracking-[0.12em] text-[var(--accent-blue-strong)] uppercase">Reminder</p>
              <p className="mt-2 text-sm font-semibold text-[var(--text)]">{n.title}</p>
              <p className="mt-1 text-sm text-[var(--text-muted)]">{n.body}</p>
            </div>
            <button
              type="button"
              onClick={() => { void handleDismiss(n.reminderId) }}
              className="rounded-md px-2 py-1 text-xs text-[var(--text-muted)] hover:bg-white"
              aria-label="Dismiss reminder"
            >
              Dismiss
            </button>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="text-[11px] text-[var(--text-muted)]">Snooze:</span>
            {[5, 10, 30].map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => { void handleSnooze(n.reminderId, m) }}
                className="rounded-lg border border-[color-mix(in_srgb,var(--accent-blue)_20%,white)] bg-white px-2 py-1 text-[11px] font-medium text-[var(--accent-blue-strong)] hover:bg-[var(--accent-blue-soft)]"
              >
                {m}m
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}
