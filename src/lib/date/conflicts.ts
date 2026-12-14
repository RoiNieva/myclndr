import { addDays, addMonths, addWeeks, parseISO } from 'date-fns'
import type { EventDraft, EventItem } from '@/types'
import { getEventDurationMs, occursOnDay } from './recurrence'

export interface ConflictHit {
  eventId: string
  title: string
  occurrenceStart: string
  occurrenceEnd: string
}

function intervalsOverlap(aStart: number, aEnd: number, bStart: number, bEnd: number) {
  return aStart < bEnd && bStart < aEnd
}

function advance(date: Date, rule: EventDraft['recurrenceRule']): Date {
  if (rule === 'daily') return addDays(date, 1)
  if (rule === 'weekly') return addWeeks(date, 1)
  if (rule === 'monthly') return addMonths(date, 1)
  return date
}

function draftOccurrences(draft: EventDraft, maxCount: number): Array<{ start: Date; end: Date }> {
  const start = parseISO(draft.start)
  const end = parseISO(draft.end)
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return []
  const duration = Math.max(end.getTime() - start.getTime(), 60_000)
  const rule = draft.recurrenceRule ?? 'none'

  if (rule === 'none') return [{ start, end: new Date(start.getTime() + duration) }]

  const out: Array<{ start: Date; end: Date }> = []
  let cursor = new Date(start)
  for (let i = 0; i < maxCount; i++) {
    out.push({ start: new Date(cursor), end: new Date(cursor.getTime() + duration) })
    const next = advance(cursor, rule)
    if (next.getTime() === cursor.getTime()) break
    cursor = next
  }
  return out
}

export function findConflicts(draft: EventDraft, existing: EventItem[], excludeEventId?: string): ConflictHit[] {
  const candidates = draftOccurrences(draft, draft.recurrenceRule === 'daily' ? 30 : draft.recurrenceRule === 'weekly' ? 12 : draft.recurrenceRule === 'monthly' ? 6 : 1)
  if (candidates.length === 0) return []

  const hits: ConflictHit[] = []
  const seen = new Set<string>()

  for (const event of existing) {
    if (excludeEventId && event.id === excludeEventId) continue
    if (event.status === 'cancelled') continue

    const baseStart = parseISO(event.start)
    if (Number.isNaN(baseStart.getTime())) continue
    const duration = getEventDurationMs(event)

    for (const cand of candidates) {
      // does this existing event occur on candidate day?
      if (!occursOnDay(event, cand.start)) continue

      const occStart = new Date(cand.start)
      occStart.setHours(baseStart.getHours(), baseStart.getMinutes(), baseStart.getSeconds(), baseStart.getMilliseconds())
      // for all-day existing events, treat as full-day block on that day
      const occEnd = event.allDay
        ? new Date(occStart.getFullYear(), occStart.getMonth(), occStart.getDate(), 23, 59, 59, 999)
        : new Date(occStart.getTime() + duration)
      const actualOccStart = event.allDay
        ? new Date(occStart.getFullYear(), occStart.getMonth(), occStart.getDate(), 0, 0, 0, 0)
        : occStart

      const aStart = cand.start.getTime()
      const aEnd = draft.allDay
        ? new Date(cand.start.getFullYear(), cand.start.getMonth(), cand.start.getDate(), 23, 59, 59, 999).getTime()
        : cand.end.getTime()
      const aStartActual = draft.allDay
        ? new Date(cand.start.getFullYear(), cand.start.getMonth(), cand.start.getDate(), 0, 0, 0, 0).getTime()
        : aStart

      if (intervalsOverlap(aStartActual, aEnd, actualOccStart.getTime(), occEnd.getTime())) {
        const key = `${event.id}`
        if (!seen.has(key)) {
          seen.add(key)
          hits.push({
            eventId: event.id,
            title: event.title,
            occurrenceStart: actualOccStart.toISOString(),
            occurrenceEnd: occEnd.toISOString(),
          })
        }
        break
      }
    }
  }

  return hits
}
