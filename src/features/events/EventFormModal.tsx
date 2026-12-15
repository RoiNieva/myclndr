import { useEffect, useMemo, useRef, useState } from 'react'
import type { Category, EventDraft, EventItem, RecurrenceEnd, RecurrenceRule } from '@/types'
import { fromLocalInputValue, getTimeZone, makeDefaultEventTimes, toLocalInputValue } from '@/lib/date/utils'

interface Props {
  open: boolean
  categories: Category[]
  initial?: EventItem | null
  initialStart?: string
  initialEnd?: string
  defaultDurationMinutes: number
  defaultReminderMinutes: number
  onClose: () => void
  onSave: (draft: EventDraft) => Promise<boolean | void>
  onDelete?: () => Promise<void>
}

function toDateInputValue(isoOrDate: string | Date): string {
  const d = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function toDraft(initial: EventItem | null | undefined, initialStart: string | undefined, initialEnd: string | undefined, defaultDurationMinutes: number, defaultReminderMinutes: number, defaultCategoryId: string): EventDraft {
  if (initial) {
    return {
      title: initial.title,
      description: initial.description ?? '',
      location: initial.location ?? '',
      start: toLocalInputValue(initial.start),
      end: toLocalInputValue(initial.end),
      allDay: initial.allDay,
      categoryId: initial.categoryId ?? defaultCategoryId,
      reminderMinutes: initial.reminderMinutes.length ? initial.reminderMinutes : [defaultReminderMinutes],
      status: initial.status,
      recurrenceRule: (initial.recurrenceRule ?? 'none') as RecurrenceRule,
      recurrenceEnd: (initial.recurrenceEnd ?? 'never') as RecurrenceEnd,
      recurrenceUntil: initial.recurrenceUntil ?? toDateInputValue(initial.start),
      recurrenceCount: initial.recurrenceCount ?? 10,
    }
  }
  const defaults = initialStart && initialEnd
    ? { start: new Date(initialStart), end: new Date(initialEnd) }
    : makeDefaultEventTimes(new Date(), defaultDurationMinutes)
  return {
    title: '',
    description: '',
    location: '',
    start: toLocalInputValue(defaults.start.toISOString()),
    end: toLocalInputValue(defaults.end.toISOString()),
    allDay: false,
    categoryId: defaultCategoryId,
    reminderMinutes: [defaultReminderMinutes],
    status: 'scheduled',
    recurrenceRule: 'none',
    recurrenceEnd: 'never',
    recurrenceUntil: toDateInputValue(defaults.start),
    recurrenceCount: 10,
  }
}

export default function EventFormModal({
  open,
  categories,
  initial,
  initialStart,
  initialEnd,
  defaultDurationMinutes,
  defaultReminderMinutes,
  onClose,
  onSave,
  onDelete,
}: Props) {
  const defaultCategoryId = categories[0]?.id ?? ''
  const seed = useMemo(
    () => toDraft(initial, initialStart, initialEnd, defaultDurationMinutes, defaultReminderMinutes, defaultCategoryId),
    [initial, initialStart, initialEnd, defaultDurationMinutes, defaultReminderMinutes, defaultCategoryId],
  )
  const [draft, setDraft] = useState<EventDraft>(seed)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const dialogRef = useRef<HTMLDivElement | null>(null)
  const titleRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    if (open) {
      setDraft(seed)
      setError(null)
      setSaving(false)
      // focus first field
      setTimeout(() => titleRef.current?.focus(), 0)
    }
  }, [open, seed])

  useEffect(() => {
    if (!open) return
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') { e.preventDefault(); onClose(); return }
      if (e.key === 'Tab' && dialogRef.current) {
        const focusables = dialogRef.current.querySelectorAll<HTMLElement>('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')
        const list = Array.from(focusables).filter((el) => !el.hasAttribute('disabled'))
        if (list.length === 0) return
        const first = list[0]
        const last = list[list.length - 1]
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  if (!open) return null

  const update = <K extends keyof EventDraft>(key: K, value: EventDraft[K]) => {
    setDraft((d) => ({ ...d, [key]: value }))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    if (!draft.title.trim()) { setError('Title is required.'); return }
    const startIso = fromLocalInputValue(draft.start)
    const endIso = fromLocalInputValue(draft.end)
    if (new Date(endIso) <= new Date(startIso)) { setError('End time must be after start time.'); return }
    setSaving(true)
    try {
      const result = await onSave({ ...draft, start: startIso, end: endIso })
      if (result === false) {
        setSaving(false)
        return
      }
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save event.')
      setSaving(false)
    }
  }

  async function handleDelete() {
    if (!onDelete) return
    if (!confirm('Delete this event?')) return
    setSaving(true)
    try {
      await onDelete()
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete event.')
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[rgba(47,42,40,0.22)] p-0 backdrop-blur-[3px] sm:items-center sm:p-4" role="dialog" aria-modal="true">
      <div ref={dialogRef} className="soft-appear max-h-[92vh] w-full overflow-auto rounded-t-3xl border border-[color-mix(in_srgb,var(--accent-blue)_18%,white)] bg-[linear-gradient(180deg,#ffffff_0%,#f8fbfd_100%)] p-5 shadow-[var(--shadow-hover)] sm:max-w-2xl sm:rounded-3xl">
        <div className="flex items-start justify-between gap-4 rounded-2xl bg-[linear-gradient(135deg,#eef7fc_0%,#ffffff_100%)] p-4 border border-[color-mix(in_srgb,var(--accent-blue)_14%,white)]">
          <div>
            <span className="pill-label">{initial ? 'Edit event' : 'New event'}</span>
            <h3 className="mt-2 text-xl font-semibold text-[var(--text)]">{initial ? 'Update your plan' : 'Add to your calendar'}</h3>
            <p className="mt-1 text-sm text-[var(--text-muted)]">Time zone: {getTimeZone()}</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg px-2 py-1 text-sm text-[var(--text-muted)] hover:bg-white hover:text-[var(--text)]" aria-label="Close dialog">Close</button>
        </div>

        <form className="mt-5 space-y-4" onSubmit={handleSubmit}>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-[var(--text)]" htmlFor="event-title">Title *</label>
            <input ref={titleRef} id="event-title" value={draft.title} onChange={(e) => update('title', e.target.value)} className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-sm outline-none focus:border-[var(--accent)]" placeholder="e.g. Doctor appointment" required />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-[var(--text)]" htmlFor="event-start">Start</label>
              <input id="event-start" type="datetime-local" value={draft.start} onChange={(e) => update('start', e.target.value)} className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-sm" />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-[var(--text)]" htmlFor="event-end">End</label>
              <input id="event-end" type="datetime-local" value={draft.end} onChange={(e) => update('end', e.target.value)} className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-sm" />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-[var(--text)]" htmlFor="event-category">Category</label>
              <select id="event-category" value={draft.categoryId} onChange={(e) => update('categoryId', e.target.value)} className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-sm">
                <option value="">None</option>
                {categories.map((c) => (<option key={c.id} value={c.id}>{c.name}</option>))}
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-[var(--text)]" htmlFor="event-reminder">Reminder</label>
              <select id="event-reminder" value={String(draft.reminderMinutes[0] ?? 10)} onChange={(e) => update('reminderMinutes', [Number(e.target.value)])} className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-sm">
                {[0, 5, 10, 15, 30, 60, 120, 1440].map((m) => (
                  <option key={m} value={m}>{m === 0 ? 'At time of event' : m === 1440 ? '1 day before' : `${m} minutes before`}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-[var(--text)]" htmlFor="event-repeat">Repeat</label>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {([
                { value: 'none', label: 'No repeat' },
                { value: 'daily', label: 'Daily' },
                { value: 'weekly', label: 'Weekly' },
                { value: 'monthly', label: 'Monthly' },
              ] as const).map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => update('recurrenceRule', opt.value)}
                  className={`rounded-xl border px-3 py-2.5 text-sm font-medium transition-all ${
                    draft.recurrenceRule === opt.value
                      ? 'border-[var(--accent-blue)] bg-[var(--accent-blue)] text-white shadow-[var(--shadow)] scale-[1.01]'
                      : 'border-[var(--border)] bg-white text-[var(--text-muted)] hover:border-[color-mix(in_srgb,var(--accent-blue)_35%,white)] hover:bg-[var(--accent-blue-soft)] hover:text-[var(--accent-blue-strong)]'
                  }`}
                  aria-pressed={draft.recurrenceRule === opt.value}
                >
                  <span className="inline-flex items-center gap-1.5">{draft.recurrenceRule === opt.value ? <span aria-hidden="true">●</span> : <span aria-hidden="true" className="opacity-30">○</span>}{opt.label}</span>
                </button>
              ))}
            </div>
            {draft.recurrenceRule !== 'none' && (
              <div className="mt-3 grid gap-3 rounded-xl border border-[color-mix(in_srgb,var(--accent-blue)_18%,white)] bg-[var(--accent-blue-soft)]/40 p-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-medium uppercase tracking-[0.12em] text-[var(--text-muted)]" htmlFor="event-repeat-end">Ends</label>
                  <select id="event-repeat-end" value={draft.recurrenceEnd} onChange={(e) => update('recurrenceEnd', e.target.value as RecurrenceEnd)} className="w-full rounded-xl border border-[var(--border)] bg-white px-3 py-2.5 text-sm">
                    <option value="never">Never</option>
                    <option value="on_date">On date</option>
                    <option value="after_count">After N times</option>
                  </select>
                </div>
                {draft.recurrenceEnd === 'on_date' && (
                  <div>
                    <label className="mb-1.5 block text-xs font-medium uppercase tracking-[0.12em] text-[var(--text-muted)]" htmlFor="event-repeat-until">End date</label>
                    <input id="event-repeat-until" type="date" value={draft.recurrenceUntil} onChange={(e) => update('recurrenceUntil', e.target.value)} className="w-full rounded-xl border border-[var(--border)] bg-white px-3 py-2.5 text-sm" />
                  </div>
                )}
                {draft.recurrenceEnd === 'after_count' && (
                  <div>
                    <label className="mb-1.5 block text-xs font-medium uppercase tracking-[0.12em] text-[var(--text-muted)]" htmlFor="event-repeat-count">Number of times</label>
                    <input id="event-repeat-count" type="number" min={1} max={365} value={draft.recurrenceCount} onChange={(e) => update('recurrenceCount', Math.max(1, Number(e.target.value) || 1))} className="w-full rounded-xl border border-[var(--border)] bg-white px-3 py-2.5 text-sm" />
                  </div>
                )}
                <p className="text-xs text-[var(--text-muted)] sm:col-span-2">Editing a repeating event updates the whole series (MVP).</p>
              </div>
            )}
            <p className="mt-2 text-xs text-[var(--text-muted)]">Repeating events show up automatically on future days.</p>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-[var(--text)]" htmlFor="event-location">Location</label>
            <input id="event-location" value={draft.location} onChange={(e) => update('location', e.target.value)} className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-sm" placeholder="Optional" />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-[var(--text)]" htmlFor="event-notes">Notes</label>
            <textarea id="event-notes" value={draft.description} onChange={(e) => update('description', e.target.value)} className="min-h-24 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-sm" placeholder="Optional notes" />
          </div>

          <div className="flex flex-wrap items-center gap-4 text-sm">
            <label className="inline-flex items-center gap-2 text-[var(--text-muted)]">
              <input type="checkbox" checked={draft.allDay} onChange={(e) => update('allDay', e.target.checked)} />
              All day
            </label>
            <label className="inline-flex items-center gap-2 text-[var(--text-muted)]">
              <span>Status</span>
              <select value={draft.status} onChange={(e) => update('status', e.target.value as EventDraft['status'])} className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2 py-1.5 text-sm">
                <option value="scheduled">Scheduled</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </label>
          </div>

          {error && <p className="rounded-xl bg-[#fbeae8] px-3 py-2 text-sm text-[#a44a42]">{error}</p>}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-4">
            <div>
              {initial && onDelete && (
                <button type="button" onClick={handleDelete} disabled={saving} className="rounded-xl px-3 py-2 text-sm text-[#a44a42] hover:bg-[#fbeae8] disabled:opacity-60">Delete</button>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button type="button" onClick={onClose} className="rounded-xl border border-[var(--border)] bg-white px-4 py-2.5 text-sm text-[var(--text-muted)] hover:bg-[var(--bg-muted)]">Cancel</button>
              <button type="submit" disabled={saving} className="rounded-xl bg-[linear-gradient(135deg,var(--accent-strong)_0%,#6f8f74_100%)] px-4 py-2.5 text-sm font-medium text-white shadow-[var(--shadow)] hover:shadow-[var(--shadow-hover)] disabled:opacity-60">
                {saving ? 'Saving...' : initial ? 'Save changes' : 'Save event'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  )
}
