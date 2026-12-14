import { useEffect, useState } from 'react'
import { useAppContext } from '@/app/AppContext'
import { saveSettings } from '@/lib/db/settings'
import type { Settings, ThemeMode, TimeFormat } from '@/types'

export default function SettingsPage() {
  const { settings } = useAppContext()
  const [local, setLocal] = useState<Settings>(settings)
  const [saved, setSaved] = useState(false)
  const [saving, setSaving] = useState(false)

  useEffect(() => { setLocal(settings) }, [settings])

  function update<K extends keyof Settings>(key: K, value: Settings[K]) {
    setLocal((s) => ({ ...s, [key]: value }))
    setSaved(false)
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    await saveSettings(local)
    setSaving(false)
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-medium text-[var(--accent-strong)]">Settings</p>
        <h2 className="mt-1 text-3xl font-semibold tracking-tight text-[var(--text)]">Make it yours</h2>
        <p className="mt-2 text-[var(--text-muted)]">Personalization, reminders, and voice settings. Changes are saved on this device.</p>
      </div>

      <form onSubmit={handleSave} className="space-y-4">
        <section className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-5 shadow-[var(--shadow)]">
          <h3 className="text-base font-semibold text-[var(--text)]">Personalization</h3>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className="block text-sm">
              <span className="mb-1.5 block font-medium text-[var(--text)]">Display name (optional)</span>
              <input value={local.displayName ?? ''} onChange={(e) => update('displayName', e.target.value)} className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-sm" placeholder="Your name" />
            </label>
            <label className="block text-sm">
              <span className="mb-1.5 block font-medium text-[var(--text)]">Theme</span>
              <select value={local.theme} onChange={(e) => update('theme', e.target.value as ThemeMode)} className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-sm">
                <option value="system">System</option>
                <option value="light">Light</option>
                <option value="dark">Dark</option>
              </select>
            </label>
            <label className="block text-sm">
              <span className="mb-1.5 block font-medium text-[var(--text)]">Time format</span>
              <select value={local.timeFormat} onChange={(e) => update('timeFormat', e.target.value as TimeFormat)} className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-sm">
                <option value="12h">12-hour</option>
                <option value="24h">24-hour</option>
              </select>
            </label>
            <label className="block text-sm">
              <span className="mb-1.5 block font-medium text-[var(--text)]">Week starts on</span>
              <select value={local.weekStartsOn} onChange={(e) => update('weekStartsOn', Number(e.target.value) as 0 | 1)} className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-sm">
                <option value={0}>Sunday</option>
                <option value={1}>Monday</option>
              </select>
            </label>
            <label className="block text-sm">
              <span className="mb-1.5 block font-medium text-[var(--text)]">Default event duration (minutes)</span>
              <input type="number" min={15} step={5} value={local.defaultEventDurationMinutes} onChange={(e) => update('defaultEventDurationMinutes', Number(e.target.value))} className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-sm" />
            </label>
            <label className="block text-sm">
              <span className="mb-1.5 block font-medium text-[var(--text)]">Default reminder (minutes before)</span>
              <select value={local.defaultReminderMinutes} onChange={(e) => update('defaultReminderMinutes', Number(e.target.value))} className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-sm">
                {[0, 5, 10, 15, 30, 60, 120, 1440].map((m) => <option key={m} value={m}>{m === 0 ? 'At time of event' : m === 1440 ? '1 day before' : `${m} minutes`}</option>)}
              </select>
            </label>
          </div>
        </section>

        <section className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-5 shadow-[var(--shadow)]">
          <h3 className="text-base font-semibold text-[var(--text)]">Reminders &amp; voice</h3>
          <div className="mt-4 space-y-4">
            <label className="flex items-center justify-between gap-4 rounded-xl bg-[var(--bg)] px-4 py-3 text-sm">
              <div>
                <p className="font-medium text-[var(--text)]">Enable voice responses</p>
                <p className="text-[var(--text-muted)]">Allow MyClndr to read schedules out loud (TTS).</p>
              </div>
              <input type="checkbox" checked={local.voice.enabled} onChange={(e) => setLocal((s) => ({ ...s, voice: { ...s.voice, enabled: e.target.checked } }))} />
            </label>
            <label className="flex items-center justify-between gap-4 rounded-xl bg-[var(--bg)] px-4 py-3 text-sm">
              <div>
                <p className="font-medium text-[var(--text)]">Notifications (planned)</p>
                <p className="text-[var(--text-muted)]">Browser notification permission and delivery are wired in Milestone 2/3.</p>
              </div>
              <input type="checkbox" checked={local.notificationsEnabled} onChange={(e) => update('notificationsEnabled', e.target.checked)} />
            </label>
          </div>
        </section>

        <section className="rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-5 shadow-[var(--shadow)]">
          <h3 className="text-base font-semibold text-[var(--text)]">Security baseline (NIST PQC-first)</h3>
          <p className="mt-2 text-sm leading-6 text-[var(--text-muted)]">
            MyClndr uses a <strong>NIST PQC-first</strong> policy: NIST-approved PQC only (FIPS 203 ML-KEM, FIPS 204 ML-DSA, FIPS 205 SLH-DSA)
            for public-key/key-establishment/signature uses where applicable; no custom crypto; no legacy/weak cryptography.
            MVP data is local-first on this device. Transport relies on platform/browser TLS (HTTPS on Vercel, TLS 1.3), preferring PQC/hybrid-PQC where supported.
          </p>
        </section>

        <div className="flex items-center gap-3">
          <button type="submit" disabled={saving} className="rounded-xl bg-[var(--accent-strong)] px-5 py-2.5 text-sm font-medium text-white hover:opacity-95 disabled:opacity-60">
            {saving ? 'Saving...' : 'Save settings'}
          </button>
          {saved && <span className="text-sm text-[var(--accent-strong)]">Saved.</span>}
        </div>
      </form>
    </div>
  )
}
