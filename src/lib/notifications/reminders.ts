import { db } from '@/lib/db/database'
import type { EventItem, Reminder } from '@/types'
import { newId, nowIso } from '@/lib/date/utils'
import { getNextOccurrenceStart as getNextOccurrenceStartForEvent } from '@/lib/date/recurrence'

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

function getNextOccurrenceStart(event: EventItem, from: Date): Date | null {
  return getNextOccurrenceStartForEvent(event, from)
}

async function scheduleNextRecurringReminder(event: EventItem, minutesBefore: number, from: Date) {
  const rule = event.recurrenceRule ?? 'none'
  if (rule === 'none') return
  // schedule for the next occurrence after the one that just fired
  const nextStart = getNextOccurrenceStart(event, new Date(from.getTime() + 60_000))
  if (!nextStart) return
  const triggerAt = new Date(nextStart.getTime() - minutesBefore * 60_000).toISOString()
  // avoid duplicate pending reminder for same event+trigger
  const existing = await db.reminders.where('eventId').equals(event.id).toArray()
  const has = existing.some((r) => r.status === 'pending' && r.minutesBefore === minutesBefore && r.triggerAt === triggerAt)
  if (has) return
  const now = nowIso()
  await db.reminders.add({
    id: newId(),
    eventId: event.id,
    triggerAt,
    minutesBefore,
    type: 'notification',
    status: 'pending',
    firedAt: null,
    message: `${event.title} starts ${minutesBefore === 0 ? 'now' : `in ${minutesBefore} min`}`,
    createdAt: now,
    updatedAt: now,
  })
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
    // Skip stale reminders (e.g. app was closed for a long time) but reschedule recurring ones
    if (triggerMs < staleCutoff) {
      await db.reminders.update(reminder.id, { status: 'missed', updatedAt: nowIso() })
      await scheduleNextRecurringReminder(event, reminder.minutesBefore, new Date(triggerMs))
      continue
    }
    results.push({ reminder, event })
  }
  results.sort((a, b) => a.reminder.triggerAt.localeCompare(b.reminder.triggerAt))
  return results
}

export async function ensureRecurringReminderScheduled(event: EventItem, now = new Date()) {
  // used by repair/sync flows; keeps one pending reminder per configured minutesBefore for next occurrence
  if (event.status !== 'scheduled' || !event.reminderMinutes?.length) return
  if ((event.recurrenceRule ?? 'none') === 'none') return
  const nextStart = getNextOccurrenceStart(event, now)
  if (!nextStart) return
  const pending = await db.reminders.where('eventId').equals(event.id).and((r) => r.status === 'pending').toArray()
  for (const minutesBefore of event.reminderMinutes) {
    const triggerAt = new Date(nextStart.getTime() - minutesBefore * 60_000).toISOString()
    const has = pending.some((r) => r.minutesBefore === minutesBefore && r.triggerAt === triggerAt)
    if (has) continue
    const stamp = nowIso()
    await db.reminders.add({
      id: newId(),
      eventId: event.id,
      triggerAt,
      minutesBefore,
      type: 'notification',
      status: 'pending',
      firedAt: null,
      message: `${event.title} starts ${minutesBefore === 0 ? 'now' : `in ${minutesBefore} min`}`,
      createdAt: stamp,
      updatedAt: stamp,
    })
  }
}

export async function syncRecurringReminders(now = new Date()) {
  const events = await db.events.toArray()
  for (const event of events) {
    if ((event.recurrenceRule ?? 'none') !== 'none') {
      await ensureRecurringReminderScheduled(event, now)
    }
  }
}

export async function markReminderFired(id: string) {
  const reminder = await db.reminders.get(id)
  await db.reminders.update(id, { status: 'fired', firedAt: nowIso(), updatedAt: nowIso() })
  if (!reminder) return
  const event = await db.events.get(reminder.eventId)
  if (!event) return
  if ((event.recurrenceRule ?? 'none') !== 'none' && event.status === 'scheduled') {
    await scheduleNextRecurringReminder(event, reminder.minutesBefore, new Date(reminder.triggerAt))
  }
}

export async function markReminderMissed(id: string) {
  await db.reminders.update(id, { status: 'missed', updatedAt: nowIso() })
}

export async function dismissReminder(id: string) {
  await db.reminders.update(id, { status: 'dismissed', updatedAt: nowIso() })
}

export async function snoozeReminder(id: string, minutes: number) {
  const reminder = await db.reminders.get(id)
  if (!reminder) return
  const event = await db.events.get(reminder.eventId)
  if (!event) {
    await db.reminders.update(id, { status: 'cancelled', updatedAt: nowIso() })
    return
  }
  const now = nowIso()
  const triggerAt = new Date(Date.now() + minutes * 60_000).toISOString()
  await db.reminders.add({
    id: newId(),
    eventId: reminder.eventId,
    triggerAt,
    minutesBefore: reminder.minutesBefore,
    type: reminder.type,
    status: 'pending',
    firedAt: null,
    message: `${event.title} (snoozed)`,
    createdAt: now,
    updatedAt: now,
  })
  await db.reminders.update(id, { status: 'dismissed', updatedAt: now })
}

export async function listReminderStatuses(limit = 20) {
  const [reminders, events] = await Promise.all([db.reminders.toArray(), db.events.toArray()])
  const eventMap = new Map(events.map((e) => [e.id, e]))
  const sorted = reminders.sort((a, b) => b.triggerAt.localeCompare(a.triggerAt)).slice(0, limit)
  return sorted.map((r) => ({
    ...r,
    eventTitle: eventMap.get(r.eventId)?.title ?? 'Deleted event',
  }))
}
