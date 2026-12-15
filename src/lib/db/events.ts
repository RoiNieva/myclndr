import { db } from './database'
import type { EventDraft, EventItem } from '@/types'
import { getTimeZone, newId, nowIso } from '@/lib/date/utils'
import { getNextOccurrenceStart } from '@/lib/date/recurrence'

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
    recurrenceEnd: draft.recurrenceRule === 'none' ? 'never' : (draft.recurrenceEnd ?? 'never'),
    recurrenceUntil: draft.recurrenceRule !== 'none' && draft.recurrenceEnd === 'on_date' ? (draft.recurrenceUntil || null) : null,
    recurrenceCount: draft.recurrenceRule !== 'none' && draft.recurrenceEnd === 'after_count' ? (Number(draft.recurrenceCount) || 1) : null,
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
    recurrenceEnd: draft.recurrenceRule === 'none' ? 'never' : (draft.recurrenceEnd ?? 'never'),
    recurrenceUntil: draft.recurrenceRule !== 'none' && draft.recurrenceEnd === 'on_date' ? (draft.recurrenceUntil || null) : null,
    recurrenceCount: draft.recurrenceRule !== 'none' && draft.recurrenceEnd === 'after_count' ? (Number(draft.recurrenceCount) || 1) : null,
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

export async function setEventStatus(id: string, status: EventItem['status']) {
  const existing = await db.events.get(id)
  if (!existing) return
  const updated = { ...existing, status, updatedAt: nowIso() }
  await db.events.put(updated)
  await syncRemindersForEvent(updated)
}

export async function rescheduleEvent(id: string, shiftMinutes: number) {
  const existing = await db.events.get(id)
  if (!existing) return
  const start = new Date(existing.start)
  const end = new Date(existing.end)
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return
  start.setMinutes(start.getMinutes() + shiftMinutes)
  end.setMinutes(end.getMinutes() + shiftMinutes)
  const updated = { ...existing, start: start.toISOString(), end: end.toISOString(), updatedAt: nowIso() }
  await db.events.put(updated)
  await syncRemindersForEvent(updated)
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
