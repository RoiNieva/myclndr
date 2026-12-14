import {
  addMinutes,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  parseISO,
  startOfMonth,
  startOfWeek,
} from 'date-fns'
import type { Settings, TimeFormat } from '@/types'

export function nowIso() {
  return new Date().toISOString()
}

export function newId() {
  return crypto.randomUUID()
}

export function getTimeZone() {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
}

export function toDateInputValue(date: Date) {
  return format(date, 'yyyy-MM-dd')
}

export function toTimeInputValue(date: Date) {
  return format(date, 'HH:mm')
}

export function toLocalInputValue(iso: string) {
  return format(parseISO(iso), "yyyy-MM-dd'T'HH:mm")
}

export function fromLocalInputValue(value: string) {
  // value like 2026-12-15T09:30 (local)
  const d = new Date(value)
  return d.toISOString()
}

export function formatDisplayDate(iso: string, timeFormat: TimeFormat = '12h') {
  const d = parseISO(iso)
  return format(d, timeFormat === '24h' ? 'EEE, MMM d, yyyy HH:mm' : 'EEE, MMM d, yyyy h:mm a')
}

export function formatDisplayTime(iso: string, timeFormat: TimeFormat = '12h') {
  const d = parseISO(iso)
  return format(d, timeFormat === '24h' ? 'HH:mm' : 'h:mm a')
}

export function formatDayHeading(date: Date) {
  return format(date, 'EEEE, MMMM d, yyyy')
}

export function formatMonthHeading(date: Date) {
  return format(date, 'MMMM yyyy')
}

export function monthGridDays(date: Date, weekStartsOn: 0 | 1) {
  const start = startOfWeek(startOfMonth(date), { weekStartsOn })
  const end = endOfWeek(endOfMonth(date), { weekStartsOn })
  const days: Date[] = []
  const cursor = new Date(start)
  while (cursor <= end) {
    days.push(new Date(cursor))
    cursor.setDate(cursor.getDate() + 1)
  }
  return days
}

export function isToday(date: Date) {
  return isSameDay(date, new Date())
}

export function sameMonth(date: Date, anchor: Date) {
  return isSameMonth(date, anchor)
}

export function dayKey(date: Date) {
  return format(date, 'yyyy-MM-dd')
}

export function makeDefaultEventTimes(base = new Date(), durationMinutes = 60) {
  const start = new Date(base)
  start.setSeconds(0, 0)
  const minutes = start.getMinutes()
  const rounded = minutes < 30 ? 30 : 60
  start.setMinutes(rounded === 60 ? 0 : 30)
  if (rounded === 60) start.setHours(start.getHours() + 1)
  const end = addMinutes(start, durationMinutes)
  return { start, end }
}

export function getDefaultSettings(): Settings {
  const now = nowIso()
  return {
    id: 'app_settings',
    displayName: '',
    theme: 'system',
    accentColor: '#7c8f7a',
    timeFormat: '12h',
    weekStartsOn: 0,
    defaultView: 'my-day',
    defaultReminderMinutes: 10,
    defaultEventDurationMinutes: 60,
    workingHours: { enabled: true, days: [1, 2, 3, 4, 5], start: '09:00', end: '17:00' },
    notificationsEnabled: false,
    voice: { enabled: true, autoSpeakReminders: false, rate: 1, pitch: 1, volume: 1, voiceURI: null, lang: null },
    onboardingCompleted: false,
    createdAt: now,
    updatedAt: now,
  }
}
