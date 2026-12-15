import { db } from './database'
import type { Category, EventItem, Reminder, Settings, TodoItem } from '@/types'
import { getDefaultSettings, newId, nowIso } from '@/lib/date/utils'

export interface MyClndrBackupV1 {
  format: 'myclndr-backup'
  version: 1
  exportedAt: string
  data: {
    events: EventItem[]
    categories: Category[]
    reminders: Reminder[]
    settings: Settings | null
    todos: TodoItem[]
  }
}

function asArray<T>(v: unknown): T[] { return Array.isArray(v) ? (v as T[]) : [] }

export async function exportBackup(): Promise<MyClndrBackupV1> {
  const [events, categories, reminders, settingsRow, todos] = await Promise.all([
    db.events.toArray(),
    db.categories.toArray(),
    db.reminders.toArray(),
    db.settings.get('app_settings'),
    db.todos.toArray(),
  ])
  return {
    format: 'myclndr-backup',
    version: 1,
    exportedAt: nowIso(),
    data: {
      events,
      categories,
      reminders,
      settings: settingsRow ?? null,
      todos,
    },
  }
}

function normalizeSettings(input: unknown): Settings {
  const base = getDefaultSettings()
  if (!input || typeof input !== 'object') return base
  const s = input as Partial<Settings>
  return {
    ...base,
    ...s,
    id: 'app_settings',
    voice: { ...base.voice, ...(s.voice ?? {}) },
    workingHours: { ...base.workingHours, ...(s.workingHours ?? {}) },
  }
}

function normalizeEvents(items: unknown): EventItem[] {
  return asArray<any>(items).flatMap((e) => {
    if (!e || typeof e !== 'object') return []
    if (typeof e.id !== 'string' || typeof e.start !== 'string' || typeof e.end !== 'string') return []
    const now = nowIso()
    const recurrenceRule = e.recurrenceRule === 'daily' || e.recurrenceRule === 'weekly' || e.recurrenceRule === 'monthly' ? e.recurrenceRule : 'none'
    const recurrenceEnd = e.recurrenceEnd === 'on_date' || e.recurrenceEnd === 'after_count' ? e.recurrenceEnd : 'never'
    return [{
      id: e.id || newId(),
      title: typeof e.title === 'string' && e.title.trim() ? e.title : 'Untitled event',
      description: typeof e.description === 'string' ? e.description : undefined,
      location: typeof e.location === 'string' ? e.location : undefined,
      start: e.start,
      end: e.end,
      allDay: Boolean(e.allDay),
      timezone: typeof e.timezone === 'string' ? e.timezone : 'UTC',
      categoryId: typeof e.categoryId === 'string' ? e.categoryId : null,
      color: typeof e.color === 'string' ? e.color : null,
      reminderMinutes: Array.isArray(e.reminderMinutes) ? e.reminderMinutes.filter((n: unknown) => typeof n === 'number') : [],
      status: e.status === 'completed' || e.status === 'cancelled' ? e.status : 'scheduled',
      recurrenceRule,
      recurrenceEnd: recurrenceRule === 'none' ? 'never' : recurrenceEnd,
      recurrenceUntil: typeof e.recurrenceUntil === 'string' ? e.recurrenceUntil : null,
      recurrenceCount: typeof e.recurrenceCount === 'number' && Number.isFinite(e.recurrenceCount) ? e.recurrenceCount : null,
      seriesId: typeof e.seriesId === 'string' ? e.seriesId : null,
      createdAt: typeof e.createdAt === 'string' ? e.createdAt : now,
      updatedAt: typeof e.updatedAt === 'string' ? e.updatedAt : now,
    } as EventItem]
  })
}

function normalizeCategories(items: unknown): Category[] {
  return asArray<any>(items).flatMap((c) => {
    if (!c || typeof c !== 'object') return []
    if (typeof c.id !== 'string' || typeof c.name !== 'string') return []
    const now = nowIso()
    return [{
      id: c.id,
      name: c.name,
      color: typeof c.color === 'string' ? c.color : '#7c8f7a',
      icon: typeof c.icon === 'string' ? c.icon : undefined,
      isDefault: Boolean(c.isDefault),
      createdAt: typeof c.createdAt === 'string' ? c.createdAt : now,
      updatedAt: typeof c.updatedAt === 'string' ? c.updatedAt : now,
    } as Category]
  })
}

function normalizeReminders(items: unknown): Reminder[] {
  return asArray<any>(items).flatMap((r) => {
    if (!r || typeof r !== 'object') return []
    if (typeof r.id !== 'string' || typeof r.eventId !== 'string' || typeof r.triggerAt !== 'string') return []
    const now = nowIso()
    const status = ['pending','fired','dismissed','missed','cancelled'].includes(r.status) ? r.status : 'pending'
    return [{
      id: r.id,
      eventId: r.eventId,
      triggerAt: r.triggerAt,
      minutesBefore: typeof r.minutesBefore === 'number' ? r.minutesBefore : 10,
      type: r.type === 'voice' || r.type === 'both' ? r.type : 'notification',
      status,
      firedAt: typeof r.firedAt === 'string' ? r.firedAt : null,
      message: typeof r.message === 'string' ? r.message : undefined,
      createdAt: typeof r.createdAt === 'string' ? r.createdAt : now,
      updatedAt: typeof r.updatedAt === 'string' ? r.updatedAt : now,
    } as Reminder]
  })
}

function normalizeTodos(items: unknown): TodoItem[] {
  return asArray<any>(items).flatMap((t) => {
    if (!t || typeof t !== 'object') return []
    if (typeof t.id !== 'string' || typeof t.date !== 'string' || typeof t.text !== 'string') return []
    const now = nowIso()
    return [{
      id: t.id,
      date: t.date,
      text: t.text,
      completed: Boolean(t.completed),
      dueTime: typeof t.dueTime === 'string' ? t.dueTime : null,
      order: typeof t.order === 'number' && Number.isFinite(t.order) ? t.order : 0,
      createdAt: typeof t.createdAt === 'string' ? t.createdAt : now,
      updatedAt: typeof t.updatedAt === 'string' ? t.updatedAt : now,
    } as TodoItem]
  })
}

export async function importBackup(raw: unknown, mode: 'replace' | 'merge' = 'replace') {
  if (!raw || typeof raw !== 'object') throw new Error('Invalid backup file.')
  const obj = raw as any
  const data = obj.data && typeof obj.data === 'object' ? obj.data : obj // allow loose format
  const events = normalizeEvents(data.events)
  const categories = normalizeCategories(data.categories)
  const reminders = normalizeReminders(data.reminders)
  const settings = normalizeSettings(data.settings)
  const todos = normalizeTodos(data.todos)

  await db.transaction('rw', db.events, db.categories, db.reminders, db.settings, db.todos, async () => {
    if (mode === 'replace') {
      await Promise.all([db.events.clear(), db.categories.clear(), db.reminders.clear(), db.settings.clear(), db.todos.clear()])
      if (categories.length) await db.categories.bulkPut(categories)
      if (events.length) await db.events.bulkPut(events)
      if (reminders.length) await db.reminders.bulkPut(reminders)
      if (todos.length) await db.todos.bulkPut(todos)
      await db.settings.put(settings)
    } else {
      if (categories.length) await db.categories.bulkPut(categories)
      if (events.length) await db.events.bulkPut(events)
      if (reminders.length) await db.reminders.bulkPut(reminders)
      if (todos.length) await db.todos.bulkPut(todos)
      await db.settings.put(settings)
    }
  })

  return { events: events.length, categories: categories.length, reminders: reminders.length, todos: todos.length }
}
