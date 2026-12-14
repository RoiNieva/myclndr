import { db } from './database'
import type { EventDraft, EventItem } from '@/types'
import { getTimeZone, newId, nowIso } from '@/lib/date/utils'

export async function listEvents(): Promise<EventItem[]> {
  return db.events.orderBy('start').toArray()
}

export async function getEvent(id: string) {
  return db.events.get(id)
}

export async function createEvent(draft: EventDraft): Promise<EventItem> {
  const now = nowIso()
  const event: EventItem = {
    id: newId(),
    title: draft.title.trim() || 'Untitled event',
    description: draft.description.trim() || undefined,
    location: draft.location.trim() || undefined,
    start: draft.start,
    end: draft.end,
    allDay: draft.allDay,
    timezone: getTimeZone(),
    categoryId: draft.categoryId || null,
    color: null,
    reminderMinutes: [...draft.reminderMinutes].sort((a, b) => a - b),
    status: draft.status,
    recurrenceRule: draft.recurrenceRule ?? 'none',
    seriesId: null,
    createdAt: now,
    updatedAt: now,
  }
  await db.events.add(event)
  await syncRemindersForEvent(event)
  return event
}

export async function updateEvent(id: string, draft: EventDraft): Promise<EventItem | undefined> {
  const existing = await db.events.get(id)
  if (!existing) return undefined
  const updated: EventItem = {
    ...existing,
    title: draft.title.trim() || 'Untitled event',
    description: draft.description.trim() || undefined,
    location: draft.location.trim() || undefined,
    start: draft.start,
    end: draft.end,
    allDay: draft.allDay,
    categoryId: draft.categoryId || null,
    reminderMinutes: [...draft.reminderMinutes].sort((a, b) => a - b),
    status: draft.status,
    recurrenceRule: draft.recurrenceRule ?? 'none',
    updatedAt: nowIso(),
  }
  await db.events.put(updated)
  await syncRemindersForEvent(updated)
  return updated
}

export async function deleteEvent(id: string) {
  await db.transaction('rw', db.events, db.reminders, async () => {
    await db.reminders.where('eventId').equals(id).delete()
    await db.events.delete(id)
  })
}

async function syncRemindersForEvent(event: EventItem) {
  await db.transaction('rw', db.reminders, async () => {
    await db.reminders.where('eventId').equals(event.id).delete()
    if (event.status !== 'scheduled' || event.reminderMinutes.length === 0) return
    const nextStart = getNextOccurrenceStart(event, new Date())
    if (!nextStart) return
    const startMs = nextStart.getTime()
    const now = nowIso()
    const reminders = event.reminderMinutes.map((minutesBefore) => {
      const triggerAt = new Date(startMs - minutesBefore * 60_000).toISOString()
      return {
        id: newId(),
        eventId: event.id,
        triggerAt,
        minutesBefore,
        type: 'notification' as const,
        status: 'pending' as const,
        firedAt: null,
        message: `${event.title} starts ${minutesBefore === 0 ? 'now' : `in ${minutesBefore} min`}`,
        createdAt: now,
        updatedAt: now,
      }
    })
    await db.reminders.bulkAdd(reminders)
  })
}

function getNextOccurrenceStart(event: EventItem, from: Date): Date | null {
  const base = new Date(event.start)
  if (Number.isNaN(base.getTime())) return null
  if (!event.recurrenceRule || event.recurrenceRule === 'none') {
    return base
  }
  const limit = 3660 // ~10 years of daily occurrences max safeguard
  let cursor = new Date(base)
  for (let i = 0; i < limit; i++) {
    if (cursor.getTime() >= from.getTime() - 60_000) return cursor
    cursor = advanceRecurrence(cursor, event.recurrenceRule)
  }
  return null
}

function advanceRecurrence(date: Date, rule: EventItem['recurrenceRule']): Date {
  const next = new Date(date)
  if (rule === 'daily') next.setDate(next.getDate() + 1)
  else if (rule === 'weekly') next.setDate(next.getDate() + 7)
  else if (rule === 'monthly') {
    const day = next.getDate()
    const months = next.getMonth()
    next.setDate(1)
    next.setMonth(months + 1)
    const lastDay = new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate()
    next.setDate(Math.min(day, lastDay))
  }
  return next
}
