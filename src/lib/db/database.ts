import Dexie, { type Table } from 'dexie'
import type { Category, EventItem, Reminder, Settings, TodoItem } from '@/types'
import { getDefaultSettings, newId, nowIso } from '@/lib/date/utils'

export class MyClndrDB extends Dexie {
  events!: Table<EventItem, string>
  categories!: Table<Category, string>
  reminders!: Table<Reminder, string>
  settings!: Table<Settings, string>
  todos!: Table<TodoItem, string>

  constructor() {
    super('myclndr')
    this.version(1).stores({
      events: 'id, start, end, categoryId, status, updatedAt, [start+end]',
      categories: 'id, name, isDefault',
      reminders: 'id, eventId, triggerAt, status, [status+triggerAt]',
      settings: 'id',
    })
    this.version(2).stores({
      events: 'id, start, end, categoryId, status, updatedAt, [start+end]',
      categories: 'id, name, isDefault',
      reminders: 'id, eventId, triggerAt, status, [status+triggerAt]',
      settings: 'id',
      todos: 'id, date, completed, createdAt, [date+completed]',
    })

    this.on('populate', () => {
      void this.seed()
    })
  }

  async seed() {
    const now = nowIso()
    const defaults: Category[] = [
      { id: newId(), name: 'Personal', color: '#7c8f7a', icon: 'user', isDefault: true, createdAt: now, updatedAt: now },
      { id: newId(), name: 'Work', color: '#6f8aa6', icon: 'briefcase', isDefault: true, createdAt: now, updatedAt: now },
      { id: newId(), name: 'Health', color: '#9a8a7a', icon: 'heart', isDefault: true, createdAt: now, updatedAt: now },
      { id: newId(), name: 'School', color: '#c9a88a', icon: 'book', isDefault: true, createdAt: now, updatedAt: now },
    ]
    await this.categories.bulkAdd(defaults)
    await this.settings.put(getDefaultSettings())
  }
}

export const db = new MyClndrDB()

export async function ensureDbReady() {
  const count = await db.settings.count()
  if (count === 0) {
    await db.settings.put(getDefaultSettings())
  }
  const catCount = await db.categories.count()
  if (catCount === 0) {
    // seed only if empty
    const now = nowIso()
    const defaults: Category[] = [
      { id: newId(), name: 'Personal', color: '#7c8f7a', icon: 'user', isDefault: true, createdAt: now, updatedAt: now },
      { id: newId(), name: 'Work', color: '#6f8aa6', icon: 'briefcase', isDefault: true, createdAt: now, updatedAt: now },
      { id: newId(), name: 'Health', color: '#9a8a7a', icon: 'heart', isDefault: true, createdAt: now, updatedAt: now },
      { id: newId(), name: 'School', color: '#c9a88a', icon: 'book', isDefault: true, createdAt: now, updatedAt: now },
    ]
    await db.categories.bulkAdd(defaults)
  }
}
