import { useParams } from 'react-router-dom'

const labels: Record<string, { title: string; subtitle: string }> = {
  day: { title: 'Day', subtitle: 'A focused timeline for your day.' },
  week: { title: 'Week', subtitle: 'See the shape of your week at a glance.' },
  month: { title: 'Month', subtitle: 'Plan ahead with a clear monthly view.' },
  year: { title: 'Year', subtitle: 'The big picture, month by month.' },
}

export default function CalendarPage() {
  const { view = 'month' } = useParams()
  const meta = labels[view] ?? labels.month

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-medium text-[var(--accent-strong)]">Calendar</p>
        <h2 className="mt-1 text-3xl font-semibold tracking-tight text-[var(--text)]">{meta.title}</h2>
        <p className="mt-2 text-[var(--text-muted)]">{meta.subtitle}</p>
      </div>

      <section className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-5 shadow-[var(--shadow)]">
        <div className="flex items-center justify-between gap-4 border-b border-[var(--border)] pb-4">
          <div>
            <p className="text-sm font-medium text-[var(--text)]">{meta.title} view</p>
            <p className="text-sm text-[var(--text-muted)]">Interactive calendar will be implemented in Milestone 3.</p>
          </div>
          <div className="rounded-full bg-[var(--bg-muted)] px-3 py-1 text-xs text-[var(--text-muted)]">Placeholder</div>
        </div>
        <div className="mt-6 grid min-h-[420px] place-items-center rounded-xl border border-dashed border-[var(--border)] bg-[var(--bg)] p-8 text-center">
          <div>
            <p className="text-base font-medium text-[var(--text)]">Calendar workspace</p>
            <p className="mt-2 max-w-md text-sm text-[var(--text-muted)]">
              This is the {meta.title.toLowerCase()} view shell. Event creation, navigation, and real calendar rendering come next.
            </p>
          </div>
        </div>
      </section>
    </div>
  )
}
