import { addDays, addMonths, addWeeks, isAfter, isBefore, isSameDay, parseISO } from 'date-fns'
import type { EventItem, RecurrenceRule } from '@/types'

export interface EventOccurrence {
  event: EventItem
  occurrenceStart: string
  occurrenceEnd: string
  isRecurringInstance: boolean
}

export function getEventDurationMs(event: EventItem): number {
  const start = parseISO(event.start).getTime()
  const end = parseISO(event.end).getTime()
  const diff = end - start
  return diff > 0 ? diff : 30 * 60_000
}

function advanceDate(date: Date, rule: RecurrenceRule): Date {
  if (rule === 'daily') return addDays(date, 1)
  if (rule === 'weekly') return addWeeks(date, 1)
  if (rule === 'monthly') return addMonths(date, 1)
  return date
}

export function occursOnDay(event: EventItem, day: Date): boolean {
  const start = parseISO(event.start)
  if (Number.isNaN(start.getTime())) return false
  const rule = event.recurrenceRule ?? 'none'
  if (rule === 'none') return isSameDay(start, day)

  // don't show before the original start day
  const dayStart = new Date(day)
  dayStart.setHours(0, 0, 0, 0)
  const baseDay = new Date(start)
  baseDay.setHours(0, 0, 0, 0)
  if (isBefore(dayStart, baseDay)) return false

  if (rule === 'daily') return true
  if (rule === 'weekly') return start.getDay() === day.getDay()
  if (rule === 'monthly') {
    const lastDayOfMonth = new Date(day.getFullYear(), day.getMonth() + 1, 0).getDate()
    const target = Math.min(start.getDate(), lastDayOfMonth)
    return day.getDate() === target
  }
  return isSameDay(start, day)
}

export function getOccurrenceForDay(event: EventItem, day: Date): EventOccurrence | null {
  if (!occursOnDay(event, day)) return null
  const start = parseISO(event.start)
  const duration = getEventDurationMs(event)
  const occStart = new Date(day)
  occStart.setHours(start.getHours(), start.getMinutes(), start.getSeconds(), start.getMilliseconds())
  const occEnd = new Date(occStart.getTime() + duration)
  return {
    event,
    occurrenceStart: occStart.toISOString(),
    occurrenceEnd: occEnd.toISOString(),
    isRecurringInstance: (event.recurrenceRule ?? 'none') !== 'none' && !isSameDay(start, day),
  }
}

export function expandEventsForDay(events: EventItem[], day: Date): EventOccurrence[] {
  return events
    .map((event) => getOccurrenceForDay(event, day))
    .filter((o): o is EventOccurrence => o !== null)
    .sort((a, b) => a.occurrenceStart.localeCompare(b.occurrenceStart))
}

export function expandEventsForRange(events: EventItem[], rangeStart: Date, rangeEnd: Date): EventOccurrence[] {
  const out: EventOccurrence[] = []
  for (const event of events) {
    const rule = event.recurrenceRule ?? 'none'
    const start = parseISO(event.start)
    if (Number.isNaN(start.getTime())) continue
    const duration = getEventDurationMs(event)

    if (rule === 'none') {
      const end = parseISO(event.end)
      if (isAfter(start, rangeEnd) || isBefore(end, rangeStart)) continue
      out.push({ event, occurrenceStart: event.start, occurrenceEnd: event.end, isRecurringInstance: false })
      continue
    }

    // iterate occurrences from base forward until past rangeEnd (with cap)
    let cursor = new Date(start)
    // fast-forward a bit for daily/weekly/monthly
    if (isBefore(cursor, rangeStart)) {
      if (rule === 'daily') {
        const daysDiff = Math.floor((rangeStart.getTime() - cursor.getTime()) / 86400000)
        if (daysDiff > 1) cursor = addDays(cursor, daysDiff - 1)
      } else if (rule === 'weekly') {
        const weeksDiff = Math.floor((rangeStart.getTime() - cursor.getTime()) / (7 * 86400000))
        if (weeksDiff > 1) cursor = addWeeks(cursor, weeksDiff - 1)
      } else if (rule === 'monthly') {
        // jump month-by-month roughly
        while (addMonths(cursor, 1) < rangeStart) cursor = addMonths(cursor, 1)
      }
    }

    let guard = 0
    while (!isAfter(cursor, rangeEnd) && guard < 500) {
      guard++
      const occEnd = new Date(cursor.getTime() + duration)
      if (!isBefore(occEnd, rangeStart) && !isAfter(cursor, rangeEnd)) {
        out.push({
          event,
          occurrenceStart: cursor.toISOString(),
          occurrenceEnd: occEnd.toISOString(),
          isRecurringInstance: !isSameDay(cursor, start),
        })
      }
      const next = advanceDate(cursor, rule)
      if (next.getTime() === cursor.getTime()) break
      cursor = next
    }
  }

  out.sort((a, b) => a.occurrenceStart.localeCompare(b.occurrenceStart))
  return out
}

export function recurrenceLabel(rule: RecurrenceRule | undefined | null): string {
  if (rule === 'daily') return 'Repeats daily'
  if (rule === 'weekly') return 'Repeats weekly'
  if (rule === 'monthly') return 'Repeats monthly'
  return 'Does not repeat'
}
