import { useEffect, useState } from 'react'
import { useAppContext } from '@/app/AppContext'
import { saveSettings } from '@/lib/db/settings'
import { exportBackup, importBackup } from '@/lib/db/backup'
import { getNotificationPermission, isNotificationSupported, listReminderStatuses, requestNotificationPermission } from '@/lib/notifications/reminders'
import { useLiveQuery } from 'dexie-react-hooks'
import { getVoices, isSpeechSupported, speak, stopSpeaking } from '@/lib/voice/tts'
import type { Settings, ThemeMode, TimeFormat } from '@/types'

export default function SettingsPage() {
  const { settings } = useAppContext()
  const [local, setLocal] = useState<Settings>(settings)
  const [saved, setSaved] = useState(false)
  const [saving, setSaving] = useState(false)
  const [notifPermission, setNotifPermission] = useState<string>(() => getNotificationPermission())
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([])
  const [backupMsg, setBackupMsg] = useState<string | null>(null)
  const [importMode, setImportMode] = useState<'replace' | 'merge'>('replace')
  const [busyBackup, setBusyBackup] = useState(false)
  const reminderRows = useLiveQuery(() => listReminderStatuses(12), [], []) ?? []

  useEffect(() => {
    if (!isSpeechSupported()) return
    const load = () => setVoices(getVoices())
    load()
    window.speechSynthesis.addEventListener('voiceschanged', load)
    return () => window.speechSynthesis.removeEventListener('voiceschanged', load)
  }, [])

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

  async function handleEnableNotifications() {
    const perm = await requestNotificationPermission()
    setNotifPermission(perm)
    if (perm === 'granted') {
      const next = { ...local, notificationsEnabled: true }
      setLocal(next)
      await saveSettings(next)
      setSaved(true)
      setTimeout(() => setSaved(false), 2000)
    }
  }

  async function handleExportBackup() {
    setBusyBackup(true)
    setBackupMsg(null)
    try {
      const backup = await exportBackup()
      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `myclndr-backup-${new Date().toISOString().slice(0,10)}.json`
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
      setBackupMsg('Backup exported.')
    } catch (e) {
      setBackupMsg(e instanceof Error ? e.message : 'Export failed.')
    } finally {
      setBusyBackup(false)
    }
  }

  async function handleImportBackup(file: File | null) {
    if (!file) return
    setBusyBackup(true)
    setBackupMsg(null)
    try {
      const text = await file.text()
      const parsed = JSON.parse(text)
      const ok = window.confirm(importMode === 'replace'
        ? 'Replace all current MyClndr data on this device with this backup?'
        : 'Merge this backup into current MyClndr data on this device?')
      if (!ok) { setBusyBackup(false); return }
      const result = await importBackup(parsed, importMode)
      setBackupMsg(`Import complete (${result.events} events, ${result.categories} categories, ${result.reminders} reminders, ${result.todos} todos). Reloading...`)
      setTimeout(() => window.location.reload(), 800)
    } catch (e) {
      setBackupMsg(e instanceof Error ? e.message : 'Import failed.')
    } finally {
      setBusyBackup(false)
    }
  }

  function handleTestVoice() {
    const ok = speak('Hello from MyClndr. This is your voice reminder test.', local.voice)
    if (!ok) alert('Voice is not available. Make sure voice is enabled and your browser supports speech synthesis.')
  }

  function handleVoiceEnabledChange(enabled: boolean) {
    const next = { ...local, voice: { ...local.voice, enabled } }
    setLocal(next)
    // Speak only when user explicitly enables voice
    if (enabled) {
      // use next.voice directly so it speaks even before save
      speak('Voice enabled. I will speak when you ask me to read your day or when a reminder needs attention.', next.voice)
    } else {
      stopSpeaking()
    }
  }

  return (
    <div className="space-y-6">
      <div className="rounded-3xl border border-[color-mix(in_srgb,var(--accent-blue)_18%,white)] bg-[linear-gradient(135deg,#eef7fc_0%,#ffffff_55%,#f8fbf8_100%)] p-5 shadow-[var(--shadow)]">
        <span className="pill-label">Settings</span>
        <h2 className="mt-3 text-3xl font-semibold tracking-tight text-[var(--text)]">Make it yours</h2>
        <p className="mt-2 text-[var(--text-muted)]">Personalization, reminders, and voice settings. Changes are saved on this device.</p>
      </div>

      <form onSubmit={handleSave} className="space-y-4">
        <section className="card-surface rounded-2xl border border-[var(--border)] bg-white/90 p-5 shadow-[var(--shadow)]">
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

        <section className="card-surface rounded-2xl border border-[var(--border)] bg-white/90 p-5 shadow-[var(--shadow)]">
          <h3 className="text-base font-semibold text-[var(--text)]">Reminders &amp; notifications</h3>
          <div className="mt-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-[var(--accent-blue-soft)]/60 border border-[color-mix(in_srgb,var(--accent-blue)_16%,white)] px-4 py-3 text-sm">
              <div>
                <p className="font-medium text-[var(--text)]">Browser notifications</p>
                <p className="text-[var(--text-muted)]">
                  Permission: <span className="font-medium text-[var(--text)]">{notifPermission}</span>
                  {!isNotificationSupported() ? ' (not supported in this browser)' : ''}
                </p>
                <p className="mt-1 text-xs text-[var(--text-muted)]">MVP note: reminders trigger while the app is open. Background delivery is planned for a later phase. For best results, install MyClndr as an app (PWA).</p>
              </div>
              <button type="button" onClick={handleEnableNotifications} className="rounded-xl border border-[color-mix(in_srgb,var(--accent-blue)_30%,white)] bg-white px-3 py-2 text-sm font-medium text-[var(--accent-blue-strong)] shadow-[var(--shadow)] hover:bg-[var(--accent-blue-soft)]">
                {notifPermission === 'granted' ? 'Permission granted' : 'Enable'}
              </button>
            </div>

            <label className="flex items-center justify-between gap-4 rounded-xl bg-[var(--bg)] px-4 py-3 text-sm border border-[var(--border)] hover:border-[color-mix(in_srgb,var(--accent-blue)_25%,white)] hover:bg-[var(--accent-blue-soft)]/20 transition-colors">
              <div>
                <p className="font-medium text-[var(--text)]">Use notifications for reminders</p>
                <p className="text-[var(--text-muted)]">Show a browser notification when a reminder is due (requires permission).</p>
              </div>
              <input type="checkbox" checked={local.notificationsEnabled} onChange={(e) => update('notificationsEnabled', e.target.checked)} />
            </label>

            <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-medium text-[var(--text)]">Reminder status (recent)</p>
                <span className="text-xs text-[var(--text-muted)]">In-app scheduler</span>
              </div>
              {reminderRows.length === 0 ? (
                <p className="mt-2 text-sm text-[var(--text-muted)]">No reminders yet.</p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {reminderRows.map((r) => (
                    <li key={r.id} className="flex items-center justify-between gap-3 rounded-lg border border-[var(--border)] bg-white px-3 py-2 text-sm">
                      <div className="min-w-0">
                        <p className="truncate font-medium text-[var(--text)]">{r.eventTitle}</p>
                        <p className="text-xs text-[var(--text-muted)]">{new Date(r.triggerAt).toLocaleString()} · {r.minutesBefore} min before</p>
                      </div>
                      <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                        r.status === 'pending' ? 'bg-[var(--accent-blue-soft)] text-[var(--accent-blue-strong)]' :
                        r.status === 'fired' ? 'bg-[#ecf7ef] text-[#4f7d5c]' :
                        r.status === 'missed' ? 'bg-[#fff3e8] text-[#b36a2c]' :
                        'bg-[#f3f1ee] text-[var(--text-muted)]'
                      }`}>{r.status}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </section>

        <section className="card-surface rounded-2xl border border-[var(--border)] bg-white/90 p-5 shadow-[var(--shadow)]">
          <h3 className="text-base font-semibold text-[var(--text)]">Voice (text-to-speech)</h3>
          <div className="mt-4 space-y-4">
            <label className="flex items-center justify-between gap-4 rounded-xl bg-[var(--bg)] px-4 py-3 text-sm border border-[var(--border)] hover:border-[color-mix(in_srgb,var(--accent-blue)_25%,white)] hover:bg-[var(--accent-blue-soft)]/20 transition-colors">
              <div>
                <p className="font-medium text-[var(--text)]">Enable voice responses</p>
                <p className="text-[var(--text-muted)]">Allow MyClndr to read schedules out loud (TTS). {isSpeechSupported() ? '' : 'Not supported in this browser.'}</p>
              </div>
              <input type="checkbox" checked={local.voice.enabled} onChange={(e) => handleVoiceEnabledChange(e.target.checked)} />
            </label>

            <label className="flex items-center justify-between gap-4 rounded-xl bg-[var(--bg)] px-4 py-3 text-sm border border-[var(--border)] hover:border-[color-mix(in_srgb,var(--accent-blue)_25%,white)] hover:bg-[var(--accent-blue-soft)]/20 transition-colors">
              <div>
                <p className="font-medium text-[var(--text)]">Speak reminders automatically</p>
                <p className="text-[var(--text-muted)]">When a reminder fires while the app is open, read it aloud.</p>
              </div>
              <input type="checkbox" checked={local.voice.autoSpeakReminders} onChange={(e) => setLocal((s) => ({ ...s, voice: { ...s.voice, autoSpeakReminders: e.target.checked } }))} />
            </label>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-sm">
                <span className="mb-1.5 block font-medium text-[var(--text)]">Voice</span>
                <select
                  value={local.voice.voiceURI ?? ''}
                  onChange={(e) => setLocal((s) => ({ ...s, voice: { ...s.voice, voiceURI: e.target.value || null } }))}
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-sm"
                >
                  <option value="">System default</option>
                  {voices.map((v) => (
                    <option key={v.voiceURI} value={v.voiceURI}>{v.name} ({v.lang}){v.default ? ' — default' : ''}</option>
                  ))}
                </select>
              </label>
              <label className="block text-sm">
                <span className="mb-1.5 block font-medium text-[var(--text)]">Volume ({Math.round(local.voice.volume * 100)}%)</span>
                <input type="range" min={0} max={1} step={0.1} value={local.voice.volume} onChange={(e) => setLocal((s) => ({ ...s, voice: { ...s.voice, volume: Number(e.target.value) } }))} className="w-full" />
              </label>
              <label className="block text-sm">
                <span className="mb-1.5 block font-medium text-[var(--text)]">Rate ({local.voice.rate.toFixed(1)}x)</span>
                <input type="range" min={0.5} max={1.5} step={0.1} value={local.voice.rate} onChange={(e) => setLocal((s) => ({ ...s, voice: { ...s.voice, rate: Number(e.target.value) } }))} className="w-full" />
              </label>
              <label className="block text-sm">
                <span className="mb-1.5 block font-medium text-[var(--text)]">Pitch ({local.voice.pitch.toFixed(1)})</span>
                <input type="range" min={0.5} max={1.5} step={0.1} value={local.voice.pitch} onChange={(e) => setLocal((s) => ({ ...s, voice: { ...s.voice, pitch: Number(e.target.value) } }))} className="w-full" />
              </label>
            </div>

            <div className="flex items-center gap-2">
              <button type="button" onClick={handleTestVoice} className="rounded-xl border border-[color-mix(in_srgb,var(--accent-blue)_30%,white)] bg-[var(--accent-blue-soft)] px-4 py-2 text-sm font-medium text-[var(--accent-blue-strong)] shadow-[var(--shadow)] hover:bg-[var(--accent-blue-mid)]">Test voice</button>
              <button type="button" onClick={() => stopSpeaking()} className="rounded-xl border border-[var(--border)] bg-white px-4 py-2 text-sm text-[var(--text-muted)] hover:bg-[var(--bg-muted)]">Stop</button>
            </div>
          </div>
        </section>

        <section className="card-surface rounded-2xl border border-[var(--border)] bg-white/90 p-5 shadow-[var(--shadow)]">
          <h3 className="text-base font-semibold text-[var(--text)]">Backup &amp; restore (local)</h3>
          <p className="mt-2 text-sm text-[var(--text-muted)]">Export your local data (events, to-dos, settings) to a JSON file, or import a backup on this device.</p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button type="button" onClick={handleExportBackup} disabled={busyBackup} className="rounded-xl border border-[color-mix(in_srgb,var(--accent-blue)_30%,white)] bg-[var(--accent-blue-soft)] px-4 py-2.5 text-sm font-medium text-[var(--accent-blue-strong)] shadow-[var(--shadow)] hover:bg-[var(--accent-blue-mid)] disabled:opacity-60">Export backup</button>
            <label className="rounded-xl border border-[var(--border)] bg-white px-4 py-2.5 text-sm text-[var(--text-muted)] shadow-[var(--shadow)] hover:bg-[var(--bg-muted)] cursor-pointer">
              <input type="file" accept="application/json,.json" className="hidden" onChange={(e) => { void handleImportBackup(e.target.files?.[0] ?? null); e.currentTarget.value = '' }} />
              Import backup
            </label>
            <select value={importMode} onChange={(e) => setImportMode(e.target.value as 'replace' | 'merge')} className="rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-sm">
              <option value="replace">Replace current data</option>
              <option value="merge">Merge into current data</option>
            </select>
          </div>
          {backupMsg && <p className="mt-3 text-sm text-[var(--text-muted)]">{backupMsg}</p>}
        </section>

        <section className="card-surface rounded-2xl border border-[var(--border)] bg-white/90 p-5 shadow-[var(--shadow)]">
          <h3 className="text-base font-semibold text-[var(--text)]">Security baseline (NIST PQC-first)</h3>
          <p className="mt-2 text-sm leading-6 text-[var(--text-muted)]">
            MyClndr uses a <strong>NIST PQC-first</strong> policy: NIST-approved PQC only (FIPS 203 ML-KEM, FIPS 204 ML-DSA, FIPS 205 SLH-DSA)
            for public-key/key-establishment/signature uses where applicable; no custom crypto; no legacy/weak cryptography.
            MVP data is local-first on this device. Transport relies on platform/browser TLS (HTTPS on Vercel, TLS 1.3), preferring PQC/hybrid-PQC where supported.
          </p>
        </section>

        <div className="flex items-center gap-3">
          <button type="submit" disabled={saving} className="rounded-xl bg-[linear-gradient(135deg,var(--accent-strong)_0%,#6f8f74_100%)] px-5 py-2.5 text-sm font-medium text-white shadow-[var(--shadow)] hover:shadow-[var(--shadow-hover)] disabled:opacity-60">
            {saving ? 'Saving...' : 'Save settings'}
          </button>
          {saved && <span className="text-sm text-[var(--accent-strong)]">Saved.</span>}
        </div>
      </form>
    </div>
  )
}
