import { db } from './database'
import type { TodoItem } from '@/types'
import { newId, nowIso } from '@/lib/date/utils'

export function dayKey(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export async function listTodosForDate(dateKey: string): Promise<TodoItem[]> {
  const items = await db.todos.where('date').equals(dateKey).toArray()
  return items.sort((a, b) => Number(a.completed) - Number(b.completed) || (a.order ?? 0) - (b.order ?? 0) || a.createdAt.localeCompare(b.createdAt))
}

export async function createTodo(dateKey: string, text: string, dueTime?: string | null): Promise<TodoItem> {
  const now = nowIso()
  const existing = await db.todos.where('date').equals(dateKey).toArray()
  const maxOrder = existing.reduce((m, t) => Math.max(m, t.order ?? 0), -1)
  const item: TodoItem = {
    id: newId(),
    date: dateKey,
    text: text.trim(),
    completed: false,
    dueTime: dueTime || null,
    order: maxOrder + 1,
    createdAt: now,
    updatedAt: now,
  }
  await db.todos.add(item)
  return item
}

export async function updateTodo(id: string, patch: Partial<Pick<TodoItem, 'text' | 'completed' | 'dueTime' | 'order' | 'date'>>) {
  const existing = await db.todos.get(id)
  if (!existing) return
  await db.todos.put({
    ...existing,
    ...patch,
    text: typeof patch.text === 'string' ? patch.text : existing.text,
    updatedAt: nowIso(),
  })
}

export async function moveTodo(id: string, direction: 'up' | 'down') {
  const item = await db.todos.get(id)
  if (!item) return
  const siblings = (await db.todos.where('date').equals(item.date).toArray())
    .filter((t) => t.completed === item.completed)
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || a.createdAt.localeCompare(b.createdAt))
  const idx = siblings.findIndex((t) => t.id === id)
  if (idx < 0) return
  const swapIdx = direction === 'up' ? idx - 1 : idx + 1
  if (swapIdx < 0 || swapIdx >= siblings.length) return
  const other = siblings[swapIdx]
  const aOrder = item.order ?? idx
  const bOrder = other.order ?? swapIdx
  const now = nowIso()
  await db.transaction('rw', db.todos, async () => {
    await db.todos.update(item.id, { order: bOrder, updatedAt: now })
    await db.todos.update(other.id, { order: aOrder, updatedAt: now })
  })
}

export async function carryOverUnfinishedTodos(fromDateKey: string, toDateKey: string): Promise<number> {
  if (fromDateKey === toDateKey) return 0
  const [fromItems, toItems] = await Promise.all([
    db.todos.where('date').equals(fromDateKey).toArray(),
    db.todos.where('date').equals(toDateKey).toArray(),
  ])
  const unfinished = fromItems.filter((t) => !t.completed)
  if (!unfinished.length) return 0
  const existingTexts = new Set(toItems.map((t) => t.text.trim().toLowerCase()))
  let maxOrder = toItems.reduce((m, t) => Math.max(m, t.order ?? 0), -1)
  const now = nowIso()
  const toCreate: TodoItem[] = []
  for (const t of unfinished.sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || a.createdAt.localeCompare(b.createdAt))) {
    const key = t.text.trim().toLowerCase()
    if (existingTexts.has(key)) continue
    existingTexts.add(key)
    maxOrder += 1
    toCreate.push({
      id: newId(),
      date: toDateKey,
      text: t.text,
      completed: false,
      dueTime: t.dueTime ?? null,
      order: maxOrder,
      createdAt: now,
      updatedAt: now,
    })
  }
  if (toCreate.length) await db.todos.bulkAdd(toCreate)
  return toCreate.length
}

export async function deleteTodo(id: string) {
  await db.todos.delete(id)
}

export async function clearCompletedTodos(dateKey: string) {
  const items = await db.todos.where('date').equals(dateKey).toArray()
  const done = items.filter((t) => t.completed)
  if (done.length) await db.todos.bulkDelete(done.map((t) => t.id))
}
