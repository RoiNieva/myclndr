import { addDays, addMonths, addWeeks, isAfter, isBefore, isSameDay, parseISO } from 'date-fns'
import type { EventDraft, EventItem, RecurrenceEnd, RecurrenceRule } from '@/types'

export interface EventOccurrence {
  event: EventItem
  occurrenceStart: string
  occurrenceEnd: string
  isRecurringInstance: boolean
}

export function getEventDurationMs(event: Pick<EventItem, 'start' | 'end'>): number {
  const start = parseISO(event.start).getTime()
  const end = parseISO(event.end).getTime()
  const diff = end - start
  return diff > 0 ? diff : 30 * 60_000
}

export function advanceDate(date: Date, rule: RecurrenceRule): Date {
  if (rule === 'daily') return addDays(date, 1)
  if (rule === 'weekly') return addWeeks(date, 1)
  if (rule === 'monthly') return addMonths(date, 1)
  return date
}

function parseLocalDay(dateStr: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr)
  if (!m) return null
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
  d.setHours(0, 0, 0, 0)
  return d
}

export function getRecurrenceEnd(event: Pick<EventItem, 'recurrenceEnd' | 'recurrenceUntil' | 'recurrenceCount'> | Pick<EventDraft, 'recurrenceEnd' | 'recurrenceUntil' | 'recurrenceCount'>): RecurrenceEnd {
  return ((event as any).recurrenceEnd ?? 'never') as RecurrenceEnd
}

export function getRecurrenceUntilDate(event: Pick<EventItem, 'recurrenceUntil'> | Pick<EventDraft, 'recurrenceUntil'>): Date | null {
  const raw = (event as any).recurrenceUntil
  if (!raw || typeof raw !== 'string') return null
  const d = parseLocalDay(raw)
  if (!d) return null
  d.setHours(23, 59, 59, 999)
  return d
}

export function getRecurrenceCount(event: Pick<EventItem, 'recurrenceCount'> | Pick<EventDraft, 'recurrenceCount'>): number | null {
  const n = (event as any).recurrenceCount
  if (typeof n !== 'number' || !Number.isFinite(n) || n < 1) return null
  return Math.floor(n)
}

export function isOccurrenceWithinEnd(
  event: Pick<EventItem, 'recurrenceRule' | 'recurrenceEnd' | 'recurrenceUntil' | 'recurrenceCount'> | Pick<EventDraft, 'recurrenceRule' | 'recurrenceEnd' | 'recurrenceUntil' | 'recurrenceCount'>,
  occurrenceStart: Date,
  occurrenceIndex: number,
): boolean {
  const rule = ((event as any).recurrenceRule ?? 'none') as RecurrenceRule
  if (rule === 'none') return occurrenceIndex === 0
  const endMode = getRecurrenceEnd(event)
  if (endMode === 'never') return true
  if (endMode === 'after_count') {
    const count = getRecurrenceCount(event)
    if (!count) return true
    return occurrenceIndex < count
  }
  if (endMode === 'on_date') {
    const until = getRecurrenceUntilDate(event)
    if (!until) return true
    return occurrenceStart.getTime() <= until.getTime()
  }
  return true
}

function monthOccurrenceMatches(start: Date, day: Date): boolean {
  const lastDayOfMonth = new Date(day.getFullYear(), day.getMonth() + 1, 0).getDate()
  const target = Math.min(start.getDate(), lastDayOfMonth)
  return day.getDate() === target
}

export function occursOnDay(event: EventItem, day: Date): boolean {
  const start = parseISO(event.start)
  if (Number.isNaN(start.getTime())) return false
  const rule = (event.recurrenceRule ?? 'none') as RecurrenceRule
  if (rule === 'none') return isSameDay(start, day)

  const dayStart = new Date(day)
  dayStart.setHours(0, 0, 0, 0)
  const baseDay = new Date(start)
  baseDay.setHours(0, 0, 0, 0)
  if (isBefore(dayStart, baseDay)) return false

  let matchesPattern = false
  if (rule === 'daily') matchesPattern = true
  else if (rule === 'weekly') matchesPattern = start.getDay() === day.getDay()
  else if (rule === 'monthly') matchesPattern = monthOccurrenceMatches(start, day)
  else matchesPattern = isSameDay(start, day)
  if (!matchesPattern) return false

  const endMode = getRecurrenceEnd(event)
  if (endMode === 'never') return true
  if (endMode === 'on_date') {
    const until = getRecurrenceUntilDate(event)
    if (!until) return true
    const occ = new Date(day)
    occ.setHours(start.getHours(), start.getMinutes(), start.getSeconds(), start.getMilliseconds())
    return occ.getTime() <= until.getTime()
  }
  if (endMode === 'after_count') {
    const count = getRecurrenceCount(event)
    if (!count) return true
    const occ = new Date(day)
    occ.setHours(start.getHours(), start.getMinutes(), start.getSeconds(), start.getMilliseconds())
    let cursor = new Date(start)
    for (let i = 0; i < count && i < 5000; i++) {
      if (isSameDay(cursor, occ)) return true
      const next = advanceDate(cursor, rule)
      if (next.getTime() === cursor.getTime()) break
      cursor = next
      if (isAfter(cursor, addDays(occ, 1))) break
    }
    return false
  }
  return true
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
    isRecurringInstance: ((event.recurrenceRule ?? 'none') as RecurrenceRule) !== 'none' && !isSameDay(start, day),
  }
}

export function expandEventsForDay(events: EventItem[], day: Date): EventOccurrence[] {
  return events
    .map((event) => getOccurrenceForDay(event, day))
    .filter((o): o is EventOccurrence => o !== null)
    .sort((a, b) => a.occurrenceStart.localeCompare(b.occurrenceStart))
}

export function getNextOccurrenceStart(event: Pick<EventItem, 'start' | 'recurrenceRule' | 'recurrenceEnd' | 'recurrenceUntil' | 'recurrenceCount'>, from: Date): Date | null {
  const base = parseISO(event.start)
  if (Number.isNaN(base.getTime())) return null
  const rule = (event.recurrenceRule ?? 'none') as RecurrenceRule
  if (rule === 'none') {
    return isAfter(base, addDays(from, -3650)) ? base : base
  }
  let cursor = new Date(base)
  for (let i = 0; i < 5000; i++) {
    if (!isOccurrenceWithinEnd(event, cursor, i)) return null
    if (cursor.getTime() >= from.getTime() - 60_000) return cursor
    const next = advanceDate(cursor, rule)
    if (next.getTime() === cursor.getTime()) return null
    cursor = next
  }
  return null
}

export function expandEventsForRange(events: EventItem[], rangeStart: Date, rangeEnd: Date): EventOccurrence[] {
  const out: EventOccurrence[] = []
  for (const event of events) {
    const rule = (event.recurrenceRule ?? 'none') as RecurrenceRule
    const start = parseISO(event.start)
    if (Number.isNaN(start.getTime())) continue
    const duration = getEventDurationMs(event)

    if (rule === 'none') {
      const end = parseISO(event.end)
      if (isAfter(start, rangeEnd) || isBefore(end, rangeStart)) continue
      out.push({ event, occurrenceStart: event.start, occurrenceEnd: event.end, isRecurringInstance: false })
      continue
    }

    let cursor = new Date(start)
    let index = 0
    const endMode = getRecurrenceEnd(event)
    const maxCount = getRecurrenceCount(event)

    if (endMode !== 'after_count' && isBefore(cursor, rangeStart)) {
      if (rule === 'daily') {
        const daysDiff = Math.floor((rangeStart.getTime() - cursor.getTime()) / 86400000)
        if (daysDiff > 1) cursor = addDays(cursor, daysDiff - 1)
      } else if (rule === 'weekly') {
        const weeksDiff = Math.floor((rangeStart.getTime() - cursor.getTime()) / (7 * 86400000))
        if (weeksDiff > 1) cursor = addWeeks(cursor, weeksDiff - 1)
      } else if (rule === 'monthly') {
        while (addMonths(cursor, 1) < rangeStart) cursor = addMonths(cursor, 1)
      }
    }

    let guard = 0
    while (!isAfter(cursor, rangeEnd) && guard < 2000) {
      guard++
      if (!isOccurrenceWithinEnd(event, cursor, index)) break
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
      index++
      if (endMode === 'on_date') {
        const until = getRecurrenceUntilDate(event)
        if (until && cursor.getTime() > until.getTime()) break
      }
      if (endMode === 'after_count' && maxCount && index >= maxCount) break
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

export function recurrenceSummary(event: Pick<EventItem, 'recurrenceRule' | 'recurrenceEnd' | 'recurrenceUntil' | 'recurrenceCount'>): string {
  const rule = (event.recurrenceRule ?? 'none') as RecurrenceRule
  if (rule === 'none') return 'Does not repeat'
  const base = recurrenceLabel(rule)
  const endMode = getRecurrenceEnd(event)
  if (endMode === 'on_date') {
    const until = getRecurrenceUntilDate(event)
    if (until) return base + ' until ' + until.toLocaleDateString()
  }
  if (endMode === 'after_count') {
    const count = getRecurrenceCount(event)
    if (count) return base + ' for ' + count + ' time' + (count === 1 ? '' : 's')
  }
  return base
}
