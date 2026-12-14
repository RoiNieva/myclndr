import { createContext, useContext } from 'react'
import type { Category, EventItem, Settings } from '@/types'

export interface AppContextValue {
  settings: Settings
  categories: Category[]
  events: EventItem[]
  openNewEvent: (defaults?: Partial<{ start: string; end: string }>) => void
  openEditEvent: (event: EventItem) => void
  refreshTick: number
}

export const AppContext = createContext<AppContextValue | null>(null)

export function useAppContext() {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useAppContext must be used within AppContext.Provider')
  return ctx
}
