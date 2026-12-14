import type { EventItem, Settings } from '@/types'
import { formatDisplayTime } from '@/lib/date/utils'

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

export function buildDaySummary(events: EventItem[], timeFormat: Settings['timeFormat'], date = new Date()): string {
  // include recurring occurrences for this day
  const sameDay = events
    .flatMap((e) => {
      const start = new Date(e.start)
      if (Number.isNaN(start.getTime()) || e.status === 'cancelled') return []
      const rule = e.recurrenceRule ?? 'none'
      let matches = false
      if (rule === 'none') {
        matches = start.getFullYear() === date.getFullYear() && start.getMonth() === date.getMonth() && start.getDate() === date.getDate()
      } else if (rule === 'daily') {
        const base = new Date(start.getFullYear(), start.getMonth(), start.getDate())
        const day = new Date(date.getFullYear(), date.getMonth(), date.getDate())
        matches = day >= base
      } else if (rule === 'weekly') {
        const base = new Date(start.getFullYear(), start.getMonth(), start.getDate())
        const day = new Date(date.getFullYear(), date.getMonth(), date.getDate())
        matches = day >= base && start.getDay() === date.getDay()
      } else if (rule === 'monthly') {
        const base = new Date(start.getFullYear(), start.getMonth(), start.getDate())
        const day = new Date(date.getFullYear(), date.getMonth(), date.getDate())
        const lastDay = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate()
        const target = Math.min(start.getDate(), lastDay)
        matches = day >= base && date.getDate() === target
      }
      if (!matches) return []
      const occStart = new Date(date)
      occStart.setHours(start.getHours(), start.getMinutes(), start.getSeconds(), start.getMilliseconds())
      return [{ ...e, start: occStart.toISOString() }]
    })
    .sort((a, b) => a.start.localeCompare(b.start))

  const dayName = date.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' })
  if (sameDay.length === 0) {
    return `Here is your schedule for ${dayName}. You have no plans scheduled. Enjoy your clear day.`
  }

  const count = sameDay.length
  const parts = sameDay.slice(0, 8).map((e) => {
    const time = e.allDay ? 'All day' : formatDisplayTime(e.start, timeFormat)
    const loc = e.location ? ` at ${e.location}` : ''
    return `${time}: ${e.title}${loc}`
  })

  const more = count > 8 ? ` You have ${count - 8} more items on your calendar.` : ''
  return `Here is your schedule for ${dayName}. You have ${count} ${count === 1 ? 'item' : 'items'}. ${parts.join('. ')}.${more}`
}

export function buildReminderMessage(title: string, minutesBefore: number) {
  if (minutesBefore <= 0) return `Reminder: ${title} is starting now.`
  if (minutesBefore === 1) return `Reminder: ${title} starts in 1 minute.`
  return `Reminder: ${title} starts in ${minutesBefore} minutes.`
}
