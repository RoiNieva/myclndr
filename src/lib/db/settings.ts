import { db } from './database'
import type { Settings } from '@/types'
import { getDefaultSettings, nowIso } from '@/lib/date/utils'

export async function getSettings(): Promise<Settings> {
  const existing = await db.settings.get('app_settings')
  if (existing) return existing
  const defaults = getDefaultSettings()
  await db.settings.put(defaults)
  return defaults
}

export async function saveSettings(patch: Partial<Settings>): Promise<Settings> {
  const current = await getSettings()
  const next: Settings = {
    ...current,
    ...patch,
    id: 'app_settings',
    workingHours: { ...current.workingHours, ...(patch.workingHours ?? {}) },
    voice: { ...current.voice, ...(patch.voice ?? {}) },
    updatedAt: nowIso(),
  }
  await db.settings.put(next)
  return next
}
