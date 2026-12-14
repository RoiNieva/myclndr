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
  const sameDay = events
    .filter((e) => {
      const d = new Date(e.start)
      return d.getFullYear() === date.getFullYear() && d.getMonth() === date.getMonth() && d.getDate() === date.getDate()
        && e.status !== 'cancelled'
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
