import { useMemo, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { addDays, addMonths, addWeeks, endOfWeek, format, isSameDay, startOfWeek } from 'date-fns'
import { useAppContext } from '@/app/AppContext'
import { formatDisplayTime, formatMonthHeading, monthGridDays, sameMonth } from '@/lib/date/utils'
import { expandEventsForDay } from '@/lib/date/recurrence'
import { rescheduleEvent, setEventStatus } from '@/lib/db/events'
import type { EventItem } from '@/types'

const labels: Record<string, { title: string; subtitle: string }> = {
  day: { title: 'Day', subtitle: 'A focused timeline for your day.' },
  week: { title: 'Week', subtitle: 'See the shape of your week at a glance.' },
  month: { title: 'Month', subtitle: 'Plan ahead with a clear monthly view.' },
  year: { title: 'Year', subtitle: 'The big picture, month by month.' },
}

export default function CalendarPage() {
  const { view = 'month' } = useParams()
  const { events, categories, settings, openNewEvent, openEditEvent } = useAppContext()
  const [cursor, setCursor] = useState(new Date())
  const meta = labels[view] ?? labels.month

  const move = (dir: -1 | 1) => {
    setCursor((d) => {
      if (view === 'day') return addDays(d, dir)
      if (view === 'week') return addWeeks(d, dir)
      if (view === 'year') return new Date(d.getFullYear() + dir, d.getMonth(), 1)
      return addMonths(d, dir)
    })
  }

  const heading = useMemo(() => {
    if (view === 'day') return format(cursor, 'EEEE, MMMM d, yyyy')
    if (view === 'week') {
      const s = startOfWeek(cursor, { weekStartsOn: settings.weekStartsOn })
      const e = endOfWeek(cursor, { weekStartsOn: settings.weekStartsOn })
      return `${format(s, 'MMM d')} – ${format(e, 'MMM d, yyyy')}`
    }
    if (view === 'year') return format(cursor, 'yyyy')
    return formatMonthHeading(cursor)
  }, [cursor, view, settings.weekStartsOn])

  const catColor = (id?: string | null) => categories.find((c) => c.id === id)?.color ?? 'var(--accent)'

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 rounded-3xl border border-[color-mix(in_srgb,var(--accent-blue)_18%,white)] bg-[linear-gradient(135deg,#eef7fc_0%,#ffffff_55%,#f8fbf8_100%)] p-5 shadow-[var(--shadow)]">
        <div>
          <span className="pill-label">Calendar</span>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight text-[var(--text)]">{meta.title}</h2>
          <p className="mt-2 text-[var(--text-muted)]">{meta.subtitle}</p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => move(-1)} className="rounded-xl border border-[var(--border)] bg-white px-3 py-2 text-sm text-[var(--text-muted)] shadow-[var(--shadow)] hover:bg-[var(--accent-blue-soft)] hover:text-[var(--accent-blue-strong)]">Prev</button>
          <button type="button" onClick={() => setCursor(new Date())} className="rounded-xl border border-[color-mix(in_srgb,var(--accent-blue)_35%,white)] bg-[var(--accent-blue-soft)] px-3 py-2 text-sm font-semibold text-[var(--accent-blue-strong)] shadow-[var(--shadow)] hover:bg-[var(--accent-blue-mid)]">Today</button>
          <button type="button" onClick={() => move(1)} className="rounded-xl border border-[var(--border)] bg-white px-3 py-2 text-sm text-[var(--text-muted)] shadow-[var(--shadow)] hover:bg-[var(--accent-blue-soft)] hover:text-[var(--accent-blue-strong)]">Next</button>
        </div>
      </div>

      <section className="card-surface rounded-2xl border border-[var(--border)] bg-white/90 p-5 shadow-[var(--shadow)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-4">
          <div>
            <p className="inline-flex rounded-full bg-[var(--accent-blue-soft)] px-3 py-1 text-base font-semibold text-[var(--accent-blue-strong)]">{heading}</p>
            <p className="mt-2 text-sm text-[var(--text-muted)]">Click a day or event to plan. Repeating events appear automatically.</p>
          </div>
          <button type="button" onClick={() => openNewEvent()} className="rounded-xl bg-[linear-gradient(135deg,var(--accent-strong)_0%,#6f8f74_100%)] px-4 py-2.5 text-sm font-medium text-white shadow-[var(--shadow)] hover:shadow-[var(--shadow-hover)]">+ Add event</button>
        </div>

        <div className="mt-5">
          {view === 'month' && <MonthView cursor={cursor} events={events} weekStartsOn={settings.weekStartsOn} timeFormat={settings.timeFormat} catColor={catColor} onOpenNew={(d) => openNewForDay(d, settings.defaultEventDurationMinutes, openNewEvent)} onOpenEdit={openEditEvent} />}
          {view === 'week' && <WeekView cursor={cursor} events={events} weekStartsOn={settings.weekStartsOn} timeFormat={settings.timeFormat} catColor={catColor} onOpenEdit={openEditEvent} onOpenNew={(d) => openNewForDay(d, settings.defaultEventDurationMinutes, openNewEvent)} />}
          {view === 'day' && <DayView cursor={cursor} events={events} timeFormat={settings.timeFormat} catColor={catColor} onOpenEdit={openEditEvent} onOpenNew={(d) => openNewForDay(d, settings.defaultEventDurationMinutes, openNewEvent)} />}
          {view === 'year' && <YearView cursor={cursor} events={events} weekStartsOn={settings.weekStartsOn} onPickMonth={(d) => setCursor(d)} />}
          {!['month', 'week', 'day', 'year'].includes(view) && <div className="text-sm text-[var(--text-muted)]">Unknown view. <Link className="text-[var(--accent-strong)] underline" to="/calendar/month">Go to month</Link></div>}
        </div>
      </section>
    </div>
  )
}

function openNewForDay(day: Date, duration: number, openNewEvent: (d?: { start: string; end: string }) => void) {
  const start = new Date(day)
  start.setHours(9, 0, 0, 0)
  const end = new Date(start.getTime() + duration * 60_000)
  openNewEvent({ start: start.toISOString(), end: end.toISOString() })
}

function MonthView({ cursor, events, weekStartsOn, timeFormat, catColor, onOpenNew, onOpenEdit }: {
  cursor: Date
  events: EventItem[]
  weekStartsOn: 0 | 1
  timeFormat: '12h' | '24h'
  catColor: (id?: string | null) => string
  onOpenNew: (d: Date) => void
  onOpenEdit: (e: EventItem) => void
}) {
  const days = monthGridDays(cursor, weekStartsOn)
  const labels = weekStartsOn === 1 ? ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
  return (
    <div>
      <div className="grid grid-cols-7 gap-2 text-center text-xs font-medium text-[var(--text-muted)]">
        {labels.map((l) => <div key={l} className="py-2">{l}</div>)}
      </div>
      <div className="grid grid-cols-7 gap-2">
        {days.map((day) => {
          const dayEvents = expandEventsForDay(events, day).filter((o) => o.event.status !== 'cancelled')
          const inMonth = sameMonth(day, cursor)
          const isToday = isSameDay(day, new Date())
          return (
            <div key={day.toISOString()} className={`min-h-[120px] rounded-xl border p-2 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[var(--shadow)] ${inMonth ? 'border-[var(--border)] bg-white/70' : 'border-transparent bg-[#f6f3ef] opacity-70'} ${isToday ? 'ring-2 ring-[var(--accent-blue)] bg-[linear-gradient(180deg,#edf6fc_0%,#f8fcff_100%)] shadow-[var(--shadow)]' : ''}`}>
              <div className="flex items-center justify-between">
                <button type="button" onClick={() => onOpenNew(day)} className={`inline-flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold transition-all ${isToday ? 'bg-[var(--accent-blue)] text-white shadow-[var(--shadow)]' : inMonth ? 'text-[var(--text)] hover:bg-[var(--accent-blue-soft)] hover:text-[var(--accent-blue-strong)]' : 'text-[var(--text-muted)] hover:bg-white'}`} title="Add event">
                  {format(day, 'd')}
                </button>
                {dayEvents.length > 0 && <span className="text-[10px] text-[var(--text-muted)]">{dayEvents.length}</span>}
              </div>
              <div className="mt-2 space-y-1">
                {dayEvents.slice(0, 3).map((o) => (
                  <button key={`${o.event.id}-${o.occurrenceStart}`} type="button" onClick={() => onOpenEdit(o.event)} className="block w-full truncate rounded-md px-1.5 py-1 text-left text-[11px] text-white shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md hover:brightness-105 active:translate-y-0" style={{ backgroundColor: catColor(o.event.categoryId) }} title={o.event.title}>
                    {!o.event.allDay ? `${formatDisplayTime(o.occurrenceStart, timeFormat)} ` : ''}{o.event.title}
                  </button>
                ))}
                {dayEvents.length > 3 && <p className="px-1 text-[10px] text-[var(--text-muted)]">+{dayEvents.length - 3} more</p>}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function hourLabel(hour: number, timeFormat: '12h' | '24h') {
  const d = new Date()
  d.setHours(hour, 0, 0, 0)
  return format(d, timeFormat === '24h' ? 'HH:00' : 'h a')
}

function WeekView({ cursor, events, weekStartsOn, timeFormat, catColor, onOpenEdit, onOpenNew }: {
  cursor: Date
  events: EventItem[]
  weekStartsOn: 0 | 1
  timeFormat: '12h' | '24h'
  catColor: (id?: string | null) => string
  onOpenEdit: (e: EventItem) => void
  onOpenNew: (d: Date) => void
}) {
  const start = startOfWeek(cursor, { weekStartsOn })
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i))
  const hours = Array.from({ length: 15 }, (_, i) => i + 7) // 7am-9pm
  const now = new Date()

  return (
    <div className="overflow-x-auto">
      <div className="min-w-[980px]">
        <div className="grid grid-cols-[72px_repeat(7,minmax(0,1fr))] gap-2">
          <div />
          {days.map((day) => {
            const isToday = isSameDay(day, now)
            return (
              <div key={day.toISOString()} className={`rounded-xl border px-2 py-2 text-center ${isToday ? 'border-[color-mix(in_srgb,var(--accent-blue)_35%,white)] bg-[var(--accent-blue-soft)]' : 'border-[var(--border)] bg-white'}`}>
                <p className={`text-xs ${isToday ? 'text-[var(--accent-blue-strong)]' : 'text-[var(--text-muted)]'}`}>{format(day, 'EEE')}</p>
                <p className={`text-sm font-semibold ${isToday ? 'text-[var(--accent-blue-strong)]' : 'text-[var(--text)]'}`}>{format(day, 'MMM d')}</p>
                <button type="button" onClick={() => onOpenNew(day)} className="mt-1 text-[11px] font-medium text-[var(--accent-blue-strong)] hover:underline">+ Add</button>
              </div>
            )
          })}
        </div>

        <div className="mt-3 space-y-1">
          <div className="grid grid-cols-[72px_repeat(7,minmax(0,1fr))] gap-2">
            <div className="pt-2 text-[11px] text-[var(--text-muted)]">All day</div>
            {days.map((day) => {
              const allDay = expandEventsForDay(events, day).filter((o) => o.event.status !== 'cancelled' && o.event.allDay)
              return (
                <div key={day.toISOString() + '-allday'} className="min-h-10 rounded-lg border border-[var(--border)] bg-white/70 p-1">
                  <div className="space-y-1">
                    {allDay.map((o) => (
                      <button key={`${o.event.id}-${o.occurrenceStart}`} type="button" onClick={() => onOpenEdit(o.event)} className="block w-full truncate rounded px-1.5 py-1 text-left text-[10px] text-white" style={{ backgroundColor: catColor(o.event.categoryId) }} title={o.event.title}>
                        {o.event.title}
                      </button>
                    ))}
                  </div>
                </div>
              )
            })}
          </div>

          {hours.map((hour) => (
            <div key={hour} className="grid grid-cols-[72px_repeat(7,minmax(0,1fr))] gap-2">
              <div className="pt-2 text-[11px] text-[var(--text-muted)]">{hourLabel(hour, timeFormat)}</div>
              {days.map((day) => {
                const slotEvents = expandEventsForDay(events, day)
                  .filter((o) => o.event.status !== 'cancelled' && !o.event.allDay && new Date(o.occurrenceStart).getHours() === hour)
                const isToday = isSameDay(day, now)
                const isNowHour = isToday && now.getHours() === hour
                return (
                  <div key={day.toISOString() + hour} className={`min-h-14 rounded-lg border p-1 ${isNowHour ? 'border-[color-mix(in_srgb,var(--accent-blue)_45%,white)] bg-[var(--accent-blue-soft)]/40' : 'border-[var(--border)] bg-white/70'}`}>
                    <div className="space-y-1">
                      {slotEvents.map((o) => (
                        <button key={`${o.event.id}-${o.occurrenceStart}`} type="button" onClick={() => onOpenEdit(o.event)} className="block w-full rounded-md border border-[var(--border)] bg-white px-1.5 py-1 text-left hover:bg-[var(--accent-blue-soft)]/30">
                          <div className="flex items-center gap-1">
                            <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: catColor(o.event.categoryId) }} />
                            <p className="truncate text-[10px] font-medium text-[var(--text)]">{o.event.title}</p>
                          </div>
                          <p className="text-[10px] text-[var(--text-muted)]">{formatDisplayTime(o.occurrenceStart, timeFormat)}</p>
                        </button>
                      ))}
                    </div>
                  </div>
                )
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function DayView({ cursor, events, timeFormat, catColor, onOpenEdit, onOpenNew }: {
  cursor: Date
  events: EventItem[]
  timeFormat: '12h' | '24h'
  catColor: (id?: string | null) => string
  onOpenEdit: (e: EventItem) => void
  onOpenNew: (d: Date) => void
}) {
  const dayEvents = expandEventsForDay(events, cursor).filter((o) => o.event.status !== 'cancelled')
  const now = new Date()
  const showNow = isSameDay(cursor, now)
  const hours = Array.from({ length: 15 }, (_, i) => i + 7) // 7am-9pm
  const allDay = dayEvents.filter((o) => o.event.allDay)
  const timed = dayEvents.filter((o) => !o.event.allDay)

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <p className="inline-flex rounded-full bg-[var(--accent-blue-soft)] px-3 py-1 text-sm font-medium text-[var(--accent-blue-strong)]">{format(cursor, 'EEEE, MMMM d')}</p>
        <button type="button" onClick={() => onOpenNew(cursor)} className="rounded-lg px-2 py-1 text-sm font-medium text-[var(--accent-blue-strong)] hover:bg-[var(--accent-blue-soft)]">+ Add event</button>
      </div>
      {showNow && <div className="mb-3 flex items-center gap-2 text-xs text-[var(--accent-blue-strong)]"><span className="h-2 w-2 rounded-full bg-[var(--accent-blue)]"></span>Now: {format(now, timeFormat === '24h' ? 'HH:mm' : 'h:mm a')}</div>}

      <div className="mb-4 rounded-xl border border-[var(--border)] bg-white/80 p-3">
        <p className="text-xs font-medium uppercase tracking-[0.12em] text-[var(--text-muted)]">All day</p>
        {allDay.length === 0 ? <p className="mt-2 text-sm text-[var(--text-muted)]">No all-day events.</p> : (
          <div className="mt-2 flex flex-wrap gap-2">
            {allDay.map((o) => (
              <button key={`${o.event.id}-${o.occurrenceStart}`} type="button" onClick={() => onOpenEdit(o.event)} className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-white shadow-sm" style={{ backgroundColor: catColor(o.event.categoryId) }}>
                {o.event.title}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="overflow-x-auto">
        <div className="min-w-[640px] space-y-1">
          {hours.map((hour) => {
            const slotEvents = timed.filter((o) => new Date(o.occurrenceStart).getHours() === hour)
            const isNowHour = showNow && now.getHours() === hour
            return (
              <div key={hour} className="grid grid-cols-[84px_minmax(0,1fr)] gap-3">
                <div className="pt-2 text-xs text-[var(--text-muted)]">{hourLabel(hour, timeFormat)}</div>
                <div className={`min-h-16 rounded-xl border p-2 ${isNowHour ? 'border-[color-mix(in_srgb,var(--accent-blue)_45%,white)] bg-[var(--accent-blue-soft)]/35' : 'border-[var(--border)] bg-white/70'}`}>
                  {slotEvents.length === 0 ? <div className="h-full rounded-lg border border-dashed border-transparent" /> : (
                    <div className="space-y-2">
                      {slotEvents.map((o) => (
                        <div key={`${o.event.id}-${o.occurrenceStart}`} className="rounded-lg border border-[var(--border)] bg-white px-3 py-2 shadow-sm">
                          <button type="button" onClick={() => onOpenEdit(o.event)} className="w-full text-left">
                            <div className="flex items-center gap-2">
                              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: catColor(o.event.categoryId) }} />
                              <p className="font-medium text-[var(--text)]">{o.event.title}</p>
                              {o.event.status === 'completed' ? <span className="rounded-full bg-[#ecf7ef] px-2 py-0.5 text-[10px] font-medium text-[#4f7d5c]">Done</span> : null}
                            </div>
                            <p className="mt-1 text-xs text-[var(--text-muted)]">{formatDisplayTime(o.occurrenceStart, timeFormat)} – {formatDisplayTime(o.occurrenceEnd, timeFormat)}{o.event.location ? ` · ${o.event.location}` : ''}</p>
                          </button>
                          <div className="mt-2 flex flex-wrap gap-2">
                            <button type="button" onClick={() => { void setEventStatus(o.event.id, o.event.status === 'completed' ? 'scheduled' : 'completed') }} className="rounded-lg px-2 py-1 text-xs text-[#4f7d5c] hover:bg-[#ecf7ef]">{o.event.status === 'completed' ? 'Mark scheduled' : 'Mark done'}</button>
                            <button type="button" onClick={() => { void setEventStatus(o.event.id, 'cancelled') }} className="rounded-lg px-2 py-1 text-xs text-[#a44a42] hover:bg-[#fbeae8]">Cancel</button>
                            <button type="button" onClick={() => { void rescheduleEvent(o.event.id, 30) }} className="rounded-lg px-2 py-1 text-xs text-[var(--accent-blue-strong)] hover:bg-[var(--accent-blue-soft)]">+30 min</button>
                            <button type="button" onClick={() => { void rescheduleEvent(o.event.id, 1440) }} className="rounded-lg px-2 py-1 text-xs text-[var(--accent-blue-strong)] hover:bg-[var(--accent-blue-soft)]">+1 day</button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {timed.length === 0 && allDay.length === 0 && (
        <div className="mt-4 rounded-xl border border-dashed border-[var(--border)] bg-[var(--bg)] px-5 py-10 text-center text-sm text-[var(--text-muted)]">No plans for this day.</div>
      )}
    </div>
  )
}

function YearView({ cursor, events, weekStartsOn, onPickMonth }: { cursor: Date; events: EventItem[]; weekStartsOn: 0 | 1; onPickMonth: (d: Date) => void }) {
  const months = Array.from({ length: 12 }, (_, i) => new Date(cursor.getFullYear(), i, 1))
  const labels = weekStartsOn === 1 ? ['M', 'T', 'W', 'T', 'F', 'S', 'S'] : ['S', 'M', 'T', 'W', 'T', 'F', 'S']
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {months.map((month) => {
        const days = monthGridDays(month, weekStartsOn)
        return (
          <button key={month.toISOString()} type="button" onClick={() => onPickMonth(month)} className="card-surface rounded-xl border border-[var(--border)] bg-white/80 p-3 text-left hover:border-[color-mix(in_srgb,var(--accent-blue)_35%,white)] hover:bg-[var(--accent-blue-soft)]/30">
            <p className="mb-2 text-sm font-semibold text-[var(--text)]">{format(month, 'MMMM')}</p>
            <div className="grid grid-cols-7 gap-1 text-[10px] text-[var(--text-muted)]">
              {labels.map((l, i) => <div key={`${month.getMonth()}-${i}`} className="text-center">{l}</div>)}
              {days.map((day) => {
                const hasEvents = expandEventsForDay(events, day).some((o) => o.event.status !== 'cancelled')
                const isToday = isSameDay(day, new Date())
                const inMonth = sameMonth(day, month)
                return (
                  <div
                    key={day.toISOString()}
                    className={`rounded py-0.5 text-center transition-colors ${!inMonth ? 'opacity-30' : ''} ${hasEvents ? 'bg-[var(--accent-blue-soft)] font-semibold text-[var(--accent-blue-strong)]' : ''} ${isToday ? 'ring-2 ring-[var(--accent-blue)] bg-[var(--accent-blue-mid)] text-[var(--accent-blue-strong)] font-bold' : ''}`}
                  >
                    {format(day, 'd')}
                  </div>
                )
              })}
            </div>
          </button>
        )
      })}
    </div>
  )
}
