import type { EventItem, Settings, TodoItem } from '@/types'
import { formatDisplayTime } from '@/lib/date/utils'
import { expandEventsForDay } from '@/lib/date/recurrence'

export function isSpeechSupported() {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window
}

export function getVoices(): SpeechSynthesisVoice[] {
  if (!isSpeechSupported()) return []
  return window.speechSynthesis.getVoices()
}

export function stopSpeaking() {
  if (!isSpeechSupported()) return
  window.speechSynthesis.cancel()
}

export function speak(text: string, voice: Settings['voice']) {
  if (!isSpeechSupported() || !voice.enabled) return false
  const utterance = new SpeechSynthesisUtterance(text)
  utterance.rate = clamp(voice.rate ?? 1, 0.5, 2)
  utterance.pitch = clamp(voice.pitch ?? 1, 0, 2)
  utterance.volume = clamp(voice.volume ?? 1, 0, 1)

  const voices = getVoices()
  const selected = voices.find((v) => v.voiceURI === voice.voiceURI) ||
    (voice.lang ? voices.find((v) => v.lang === voice.lang) : undefined)
  if (selected) utterance.voice = selected
  if (voice.lang) utterance.lang = voice.lang

  window.speechSynthesis.cancel()
  window.speechSynthesis.speak(utterance)
  return true
}

function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n))
}

export function buildDaySummary(events: EventItem[], timeFormat: Settings['timeFormat'], date = new Date(), todos: TodoItem[] = []): string {
  const todays = expandEventsForDay(events, date).filter((o) => o.event.status !== 'cancelled')
  const openTodos = todos.filter((t) => !t.completed)
  if (todays.length === 0 && openTodos.length === 0) return 'You have no events or to-dos scheduled for today.'
  const parts: string[] = []
  parts.push(`Here is your day. You have ${todays.length} ${todays.length === 1 ? 'event' : 'events'}${openTodos.length ? ` and ${openTodos.length} open ${openTodos.length === 1 ? 'to-do' : 'to-dos'}` : ''}.`)
  for (const occ of todays.slice(0, 8)) {
    const time = occ.event.allDay ? 'All day' : formatDisplayTime(occ.occurrenceStart, timeFormat)
    parts.push(`${time}: ${occ.event.title}${occ.event.location ? ` at ${occ.event.location}` : ''}.`)
  }
  if (todays.length > 8) parts.push(`And ${todays.length - 8} more events.`)
  if (openTodos.length) {
    parts.push(`Open to-dos: ${openTodos.slice(0, 5).map((t) => t.text).join(', ')}${openTodos.length > 5 ? `, and ${openTodos.length - 5} more.` : '.'}`)
  }
  return parts.join(' ')
}

export function buildReminderMessage(title: string, minutesBefore: number) {
  if (minutesBefore <= 0) return `Reminder: ${title} is starting now.`
  if (minutesBefore === 1) return `Reminder: ${title} starts in 1 minute.`
  return `Reminder: ${title} starts in ${minutesBefore} minutes.`
}
