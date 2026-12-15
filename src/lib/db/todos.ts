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
  return items.sort((a, b) => Number(a.completed) - Number(b.completed) || a.createdAt.localeCompare(b.createdAt))
}

export async function createTodo(dateKey: string, text: string): Promise<TodoItem> {
  const now = nowIso()
  const item: TodoItem = {
    id: newId(),
    date: dateKey,
    text: text.trim(),
    completed: false,
    createdAt: now,
    updatedAt: now,
  }
  await db.todos.add(item)
  return item
}

export async function updateTodo(id: string, patch: Partial<Pick<TodoItem, 'text' | 'completed'>>) {
  const existing = await db.todos.get(id)
  if (!existing) return
  await db.todos.put({
    ...existing,
    ...patch,
    text: typeof patch.text === 'string' ? patch.text : existing.text,
    updatedAt: nowIso(),
  })
}

export async function deleteTodo(id: string) {
  await db.todos.delete(id)
}

export async function clearCompletedTodos(dateKey: string) {
  const items = await db.todos.where('date').equals(dateKey).toArray()
  const done = items.filter((t) => t.completed)
  if (done.length) await db.todos.bulkDelete(done.map((t) => t.id))
}
