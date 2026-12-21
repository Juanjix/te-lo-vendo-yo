'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { changedValues, type OwnerField, type OwnerValues } from '@/domain/listing/owner-draft'
import type { AssetKindCode } from '@/domain/inventory/labels'

/**
 * Autosave of the guided form.
 *
 *  - «saved» only appears after the server confirmed. While offline the status says so.
 *  - One request at a time, only with the fields that changed; failures retry with growing pauses
 *    and as soon as the connection returns. Repeating a save that did arrive is harmless (the
 *    database answers with the current version).
 *  - What has not reached the server is also kept in this browser, only as a parachute if the page
 *    closes without signal. The database is the source of truth.
 */
export type SaveStatus = 'saved' | 'pending' | 'saving' | 'offline' | 'conflict' | 'expired'

const DELAY_MS = 900
const TIMEOUT_MS = 15_000
const RETRY_MS = [3_000, 8_000, 20_000, 60_000]
export const backupKey = (revisionId: string) => `tlv-borrador-${revisionId}`

interface Backup {
  readonly version: string
  readonly values: Partial<OwnerValues>
}
function readBackup(revisionId: string): Backup | null {
  try {
    const raw = window.localStorage.getItem(backupKey(revisionId))
    return raw ? (JSON.parse(raw) as Backup) : null
  } catch {
    return null
  }
}
function writeBackup(revisionId: string, backup: Backup | null) {
  try {
    if (backup) window.localStorage.setItem(backupKey(revisionId), JSON.stringify(backup))
    else window.localStorage.removeItem(backupKey(revisionId))
  } catch {
    // Private mode or full storage: autosave still works, without the parachute.
  }
}

export function useDraftAutosave({
  url,
  kind,
  revisionId,
  initialVersion,
  initialValues,
}: {
  url: string
  kind: AssetKindCode
  revisionId: string
  initialVersion: string
  initialValues: OwnerValues
}) {
  const [values, setValues] = useState(initialValues)
  const [status, setStatus] = useState<SaveStatus>('saved')
  const [errors, setErrors] = useState<Readonly<Partial<Record<OwnerField, string>>>>({})
  const [savedAt, setSavedAt] = useState<Date | null>(null)
  const [recovery, setRecovery] = useState<{
    applied: boolean
    values: Partial<OwnerValues>
  } | null>(null)

  const latest = useRef(initialValues)
  const saved = useRef(initialValues)
  const version = useRef(initialVersion)
  const running = useRef<Promise<boolean> | null>(null)
  const timer = useRef<number | undefined>(undefined)
  const attempt = useRef(0)
  const blocked = useRef(false)

  const request = useCallback(
    (sent: Partial<OwnerValues>, keepalive = false) =>
      fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          revision: revisionId,
          version: version.current,
          kind,
          values: sent,
        }),
        keepalive,
        ...(keepalive ? {} : { signal: AbortSignal.timeout(TIMEOUT_MS) }),
      }),
    [url, kind, revisionId],
  )

  const retry = useRef<() => void>(() => undefined)
  const send = useCallback(
    async (sent: Partial<OwnerValues>): Promise<boolean> => {
      setStatus('saving')
      const later = () => {
        setStatus('offline')
        const pause = RETRY_MS[Math.min(attempt.current, RETRY_MS.length - 1)]!
        attempt.current += 1
        timer.current = window.setTimeout(() => retry.current(), pause)
        return false
      }
      let response: Response
      try {
        response = await request(sent)
      } catch {
        return later()
      }
      if (response.status === 401 || response.status === 409) {
        blocked.current = true
        setStatus(response.status === 401 ? 'expired' : 'conflict')
        return false
      }
      const answer = (await response.json().catch(() => null)) as {
        version?: string
        errors?: Partial<Record<OwnerField, string>>
      } | null
      if (!response.ok || !answer?.version) return later()
      attempt.current = 0
      version.current = answer.version
      // Fields with a problem stay marked as such; the rest is stored. Both count as delivered: the
      // wrong value is not sent again until it changes.
      saved.current = { ...saved.current, ...sent }
      const rejected = answer.errors ?? {}
      setErrors((previous) => {
        const next = { ...previous }
        for (const field of Object.keys(sent) as OwnerField[]) delete next[field]
        return { ...next, ...rejected }
      })
      setSavedAt(new Date())
      return true
    },
    [request],
  )

  /** Sends what is pending. True when everything on screen is stored. */
  const save = useCallback(async (): Promise<boolean> => {
    window.clearTimeout(timer.current)
    for (;;) {
      if (running.current) {
        await running.current
        continue
      }
      const sent = changedValues(kind, latest.current, saved.current)
      if (Object.keys(sent).length === 0) {
        if (!blocked.current) setStatus('saved')
        writeBackup(revisionId, null)
        return true
      }
      if (blocked.current) return false
      running.current = send(sent)
      const ok = await running.current
      running.current = null
      if (!ok) return false
    }
  }, [kind, revisionId, send])
  useEffect(() => {
    retry.current = () => void save()
  }, [save])

  const change = useCallback(
    (update: Partial<OwnerValues>) => {
      latest.current = { ...latest.current, ...update }
      setValues(latest.current)
      const pending = changedValues(kind, latest.current, saved.current)
      writeBackup(revisionId, { version: version.current, values: pending })
      if (blocked.current) return
      setStatus((current) => (current === 'offline' ? current : 'pending'))
      window.clearTimeout(timer.current)
      timer.current = window.setTimeout(() => void save(), DELAY_MS)
    },
    [kind, revisionId, save],
  )

  // Something this browser did not manage to send last time.
  useEffect(() => {
    const backup = readBackup(revisionId)
    if (!backup) return
    const restored = { ...latest.current, ...backup.values }
    if (Object.keys(changedValues(kind, restored, saved.current)).length === 0) {
      writeBackup(revisionId, null)
      return
    }
    // Same version as the server: nothing newer to lose. Otherwise the draft moved on (another
    // phone, or a save whose answer got lost) and the person decides.
    const applied = backup.version === version.current
    setRecovery({ applied, values: backup.values })
    if (applied) change(backup.values)
  }, [change, kind, revisionId])

  useEffect(() => {
    const online = () => {
      attempt.current = 0
      void save()
    }
    const offline = () => setStatus((s) => (s === 'saved' || blocked.current ? s : 'offline'))
    const unsent = () => changedValues(kind, latest.current, saved.current)
    const leaving = (event: BeforeUnloadEvent) => {
      if (Object.keys(unsent()).length) event.preventDefault()
    }
    const hidden = () => {
      const sent = unsent()
      if (document.visibilityState !== 'hidden' || blocked.current || running.current) return
      // The answer may never be read: the parachute stays until a confirmed save removes it.
      if (Object.keys(sent).length) void request(sent, true).catch(() => null)
    }
    window.addEventListener('online', online)
    window.addEventListener('offline', offline)
    window.addEventListener('beforeunload', leaving)
    document.addEventListener('visibilitychange', hidden)
    return () => {
      window.removeEventListener('online', online)
      window.removeEventListener('offline', offline)
      window.removeEventListener('beforeunload', leaving)
      document.removeEventListener('visibilitychange', hidden)
      window.clearTimeout(timer.current)
      // Leaving through a link of the site: last attempt, like when the page is hidden.
      const sent = unsent()
      if (!blocked.current && !running.current && Object.keys(sent).length)
        void request(sent, true).catch(() => null)
    }
  }, [kind, request, save])

  return {
    values,
    errors,
    status,
    savedAt,
    recovery,
    answerRecovery: (accept: boolean) => {
      if (accept && recovery) change(recovery.values)
      if (!accept) writeBackup(revisionId, null)
      setRecovery(null)
    },
    change,
    save,
    currentVersion: () => version.current,
  }
}
export type DraftAutosave = ReturnType<typeof useDraftAutosave>
