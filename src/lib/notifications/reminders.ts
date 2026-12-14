import { db } from '@/lib/db/database'
import type { EventItem, Reminder } from '@/types'
import { nowIso } from '@/lib/date/utils'

export function isNotificationSupported() {
  return typeof window !== 'undefined' && 'Notification' in window
}

export function getNotificationPermission(): NotificationPermission | 'unsupported' {
  if (!isNotificationSupported()) return 'unsupported'
  return Notification.permission
}

export async function requestNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (!isNotificationSupported()) return 'unsupported'
  if (Notification.permission === 'granted') return 'granted'
  if (Notification.permission === 'denied') return 'denied'
  return Notification.requestPermission()
}

export async function showBrowserNotification(title: string, body: string) {
  if (!isNotificationSupported()) return false
  if (Notification.permission !== 'granted') return false
  try {
    const reg = await navigator.serviceWorker?.getRegistration()
    if (reg) {
      await reg.showNotification(title, {
        body,
        tag: `myclndr-${Date.now()}`,
        icon: '/favicon.svg',
        badge: '/favicon.svg',
      })
      return true
    }
    new Notification(title, { body, icon: '/favicon.svg' })
    return true
  } catch {
    return false
  }
}

export async function getDueReminders(now = new Date()): Promise<Array<{ reminder: Reminder; event: EventItem }>> {
  const nowMs = now.getTime()
  const staleCutoff = nowMs - 2 * 60 * 60 * 1000 // don't fire reminders older than 2 hours
  const reminders = await db.reminders.where('status').equals('pending').toArray()
  const due = reminders.filter((r) => new Date(r.triggerAt).getTime() <= nowMs)
  const results: Array<{ reminder: Reminder; event: EventItem }> = []
  for (const reminder of due) {
    const triggerMs = new Date(reminder.triggerAt).getTime()
    const event = await db.events.get(reminder.eventId)
    if (!event) {
      await db.reminders.update(reminder.id, { status: 'cancelled', updatedAt: nowIso() })
      continue
    }
    if (event.status !== 'scheduled') {
      await db.reminders.update(reminder.id, { status: 'cancelled', updatedAt: nowIso() })
      continue
    }
    // Skip stale reminders (e.g. app was closed for a long time)
    if (triggerMs < staleCutoff) {
      await db.reminders.update(reminder.id, { status: 'missed', updatedAt: nowIso() })
      continue
    }
    results.push({ reminder, event })
  }
  results.sort((a, b) => a.reminder.triggerAt.localeCompare(b.reminder.triggerAt))
  return results
}

export async function markReminderFired(id: string) {
  await db.reminders.update(id, { status: 'fired', firedAt: nowIso(), updatedAt: nowIso() })
}

export async function markReminderMissed(id: string) {
  await db.reminders.update(id, { status: 'missed', updatedAt: nowIso() })
}
