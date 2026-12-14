import { useMemo, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { addDays, addMonths, addWeeks, endOfWeek, format, isSameDay, startOfWeek } from 'date-fns'
import { useAppContext } from '@/app/AppContext'
import { formatDisplayTime, formatMonthHeading, monthGridDays, sameMonth } from '@/lib/date/utils'
import { expandEventsForDay } from '@/lib/date/recurrence'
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
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-[var(--accent-strong)]">Calendar</p>
          <h2 className="mt-1 text-3xl font-semibold tracking-tight text-[var(--text)]">{meta.title}</h2>
          <p className="mt-2 text-[var(--text-muted)]">{meta.subtitle}</p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => move(-1)} className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3 py-2 text-sm hover:bg-[var(--bg-muted)]">Prev</button>
          <button type="button" onClick={() => setCursor(new Date())} className="rounded-xl border border-[var(--accent-blue)] bg-[var(--accent-blue-soft)] px-3 py-2 text-sm font-medium text-[var(--accent-blue-strong)] hover:opacity-90">Today</button>
          <button type="button" onClick={() => move(1)} className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3 py-2 text-sm hover:bg-[var(--bg-muted)]">Next</button>
        </div>
      </div>

      <section className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-5 shadow-[var(--shadow)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-4">
          <div>
            <p className="text-base font-semibold text-[var(--text)]">{heading}</p>
            <p className="text-sm text-[var(--text-muted)]">Click a day or event to plan. Repeating events appear automatically.</p>
          </div>
          <button type="button" onClick={() => openNewEvent()} className="rounded-xl bg-[var(--accent-strong)] px-4 py-2 text-sm font-medium text-white">+ Add event</button>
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
            <div key={day.toISOString()} className={`min-h-[120px] rounded-xl border p-2 ${inMonth ? 'border-[var(--border)] bg-[var(--bg)]' : 'border-transparent bg-[#f6f3ef] opacity-70'} ${isToday ? 'ring-2 ring-[var(--accent-blue)] bg-[var(--accent-blue-soft)]/40' : ''}`}>
              <div className="flex items-center justify-between">
                <button type="button" onClick={() => onOpenNew(day)} className={`text-xs font-medium hover:underline ${isToday ? 'text-[var(--accent-blue-strong)]' : inMonth ? 'text-[var(--text)]' : 'text-[var(--text-muted)]'}`} title="Add event">
                  {format(day, 'd')}
                </button>
                {dayEvents.length > 0 && <span className="text-[10px] text-[var(--text-muted)]">{dayEvents.length}</span>}
              </div>
              <div className="mt-2 space-y-1">
                {dayEvents.slice(0, 3).map((o) => (
                  <button key={`${o.event.id}-${o.occurrenceStart}`} type="button" onClick={() => onOpenEdit(o.event)} className="block w-full truncate rounded-md px-1.5 py-1 text-left text-[11px] text-white" style={{ backgroundColor: catColor(o.event.categoryId) }} title={o.event.title}>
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
  return (
    <div className="grid gap-3 md:grid-cols-7">
      {days.map((day) => {
        const dayEvents = expandEventsForDay(events, day).filter((o) => o.event.status !== 'cancelled')
        const isToday = isSameDay(day, new Date())
        return (
          <div key={day.toISOString()} className={`rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3 ${isToday ? 'ring-2 ring-[var(--accent-blue)] bg-[var(--accent-blue-soft)]/30' : ''}`}>
            <div className="flex items-center justify-between">
              <div>
                <p className={`text-xs ${isToday ? 'text-[var(--accent-blue-strong)]' : 'text-[var(--text-muted)]'}`}>{format(day, 'EEE')}</p>
                <p className={`text-sm font-semibold ${isToday ? 'text-[var(--accent-blue-strong)]' : 'text-[var(--text)]'}`}>{format(day, 'MMM d')}</p>
              </div>
              <button type="button" onClick={() => onOpenNew(day)} className="text-xs text-[var(--accent-strong)] hover:underline">+ Add</button>
            </div>
            <div className="mt-3 space-y-2">
              {dayEvents.length === 0 ? <p className="text-xs text-[var(--text-muted)]">No plans</p> :
                dayEvents.map((o) => (
                  <button key={`${o.event.id}-${o.occurrenceStart}`} type="button" onClick={() => onOpenEdit(o.event)} className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] px-2 py-2 text-left">
                    <div className="flex items-center gap-2">
                      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: catColor(o.event.categoryId) }} />
                      <p className="truncate text-xs font-medium text-[var(--text)]">{o.event.title}</p>
                    </div>
                    <p className="mt-1 text-[11px] text-[var(--text-muted)]">{o.event.allDay ? 'All day' : formatDisplayTime(o.occurrenceStart, timeFormat)}</p>
                  </button>
                ))}
            </div>
          </div>
        )
      })}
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
  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <p className="text-sm text-[var(--text-muted)]">{format(cursor, 'EEEE, MMMM d')}</p>
        <button type="button" onClick={() => onOpenNew(cursor)} className="text-sm text-[var(--accent-strong)] hover:underline">+ Add event</button>
      </div>
      {dayEvents.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[var(--border)] bg-[var(--bg)] px-5 py-10 text-center text-sm text-[var(--text-muted)]">No plans for this day.</div>
      ) : (
        <ul className="space-y-3">
          {dayEvents.map((o) => (
            <li key={`${o.event.id}-${o.occurrenceStart}`}>
              <button type="button" onClick={() => onOpenEdit(o.event)} className="flex w-full items-start gap-3 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 py-3 text-left hover:bg-[var(--bg-muted)]">
                <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: catColor(o.event.categoryId) }} />
                <div>
                  <p className="font-medium text-[var(--text)]">
                    {o.event.title}
                    {o.event.recurrenceRule && o.event.recurrenceRule !== 'none' ? (
                      <span className="ml-2 rounded-full bg-[var(--accent-blue-soft)] px-2 py-0.5 text-[10px] font-medium text-[var(--accent-blue-strong)]">Repeats</span>
                    ) : null}
                  </p>
                  <p className="mt-1 text-sm text-[var(--text-muted)]">
                    {o.event.allDay ? 'All day' : `${formatDisplayTime(o.occurrenceStart, timeFormat)} – ${formatDisplayTime(o.occurrenceEnd, timeFormat)}`}
                    {o.event.location ? ` · ${o.event.location}` : ''}
                  </p>
                  {o.event.description && <p className="mt-1 text-sm text-[var(--text-muted)]">{o.event.description}</p>}
                </div>
              </button>
            </li>
          ))}
        </ul>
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
          <button key={month.toISOString()} type="button" onClick={() => onPickMonth(month)} className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3 text-left hover:bg-[var(--bg-muted)]">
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
                    className={`rounded py-0.5 text-center ${!inMonth ? 'opacity-30' : ''} ${hasEvents ? 'bg-[var(--accent-blue-soft)] font-semibold text-[var(--accent-blue-strong)]' : ''} ${isToday ? 'ring-1 ring-[var(--accent-blue)]' : ''}`}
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
