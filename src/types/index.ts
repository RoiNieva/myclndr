export type EventStatus = 'scheduled' | 'completed' | 'cancelled'
export type RecurrenceRule = 'none' | 'daily' | 'weekly' | 'monthly'
export type RecurrenceEnd = 'never' | 'on_date' | 'after_count'

export interface EventItem {
  id: string
  title: string
  description?: string
  location?: string
  start: string // ISO datetime
  end: string // ISO datetime
  allDay: boolean
  timezone: string
  categoryId?: string | null
  color?: string | null
  reminderMinutes: number[]
  status: EventStatus
  recurrenceRule: RecurrenceRule
  recurrenceEnd: RecurrenceEnd
  recurrenceUntil?: string | null // YYYY-MM-DD (inclusive) for on_date
  recurrenceCount?: number | null // total occurrences including first
  seriesId?: string | null
  createdAt: string
  updatedAt: string
}

export interface Category {
  id: string
  name: string
  color: string
  icon?: string
  isDefault?: boolean
  createdAt: string
  updatedAt: string
}

export type ReminderType = 'notification' | 'voice' | 'both'
export type ReminderStatus = 'pending' | 'fired' | 'dismissed' | 'missed' | 'cancelled'

export interface Reminder {
  id: string
  eventId: string
  triggerAt: string
  minutesBefore: number
  type: ReminderType
  status: ReminderStatus
  firedAt?: string | null
  message?: string
  createdAt: string
  updatedAt: string
}

export interface TodoItem {
  id: string
  date: string // YYYY-MM-DD local date key
  text: string
  completed: boolean
  dueTime?: string | null // HH:mm
  order: number
  createdAt: string
  updatedAt: string
}

export type ThemeMode = 'light' | 'dark' | 'system'
export type TimeFormat = '12h' | '24h'

export interface WorkingHours {
  enabled: boolean
  days: number[] // 0=Sun ... 6=Sat
  start: string // HH:mm
  end: string // HH:mm
}

export interface VoiceSettings {
  enabled: boolean
  autoSpeakReminders: boolean
  rate: number
  pitch: number
  volume: number
  voiceURI?: string | null
  lang?: string | null
}

export interface Settings {
  id: 'app_settings'
  displayName?: string
  theme: ThemeMode
  accentColor: string
  timeFormat: TimeFormat
  weekStartsOn: 0 | 1
  defaultView: 'my-day' | 'day' | 'week' | 'month' | 'year'
  defaultReminderMinutes: number
  defaultEventDurationMinutes: number
  workingHours: WorkingHours
  notificationsEnabled: boolean
  voice: VoiceSettings
  onboardingCompleted: boolean
  createdAt: string
  updatedAt: string
}

export type CalendarView = 'day' | 'week' | 'month' | 'year'

export interface EventDraft {
  title: string
  description: string
  location: string
  start: string
  end: string
  allDay: boolean
  categoryId: string
  reminderMinutes: number[]
  status: EventStatus
  recurrenceRule: RecurrenceRule
  recurrenceEnd: RecurrenceEnd
  recurrenceUntil: string
  recurrenceCount: number
}
