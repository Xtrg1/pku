import { useLiveQuery } from 'dexie-react-hooks'
import { type ChangeEvent, useRef, useState } from 'react'
import { createBackup } from '@/data/backup/export'
import type { Backup } from '@/data/backup/format'
import { BackupError, importBackup, type ImportPlan, planImport, readBackup } from '@/data/backup/import'
import { settings } from '@/data/repos/settings'
import { strings } from '@/strings/en'
import { Button } from '@/ui/button'
import { Dialog } from '@/ui/dialog'
import { formatDate } from '@/ui/format-date'
import { attempt, showToast } from '@/ui/toast'
import { Group, Row } from './rows'

const t = strings.backup

function downloadFile(bytes: Uint8Array<ArrayBuffer>, name: string) {
  const url = URL.createObjectURL(new Blob([bytes], { type: 'application/zip' }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

export function BackupGroup() {
  const last = useLiveQuery(async () => (await settings.get()).lastBackupAt)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const [pending, setPending] = useState<{ backup: Backup; plan: ImportPlan } | null>(null)
  const input = useRef<HTMLInputElement>(null)

  async function download() {
    setBusy(true)
    await attempt(async () => {
      const startedAt = Date.now()
      const day = new Date(startedAt - new Date(startedAt).getTimezoneOffset() * 60_000).toISOString().slice(0, 10)
      downloadFile(await createBackup(), `pku-backup-${day}.zip`)
      await settings.set('lastBackupAt', startedAt)
      showToast(t.done)
    })
    setBusy(false)
  }

  async function choose(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setBusy(true)
    setProblem(null)
    try {
      const backup = await readBackup(file)
      setPending({ backup, plan: await planImport(backup) })
    } catch (error) {
      setProblem(error instanceof BackupError ? t.problems[error.problem] : strings.common.failed)
    }
    setBusy(false)
  }

  async function restore() {
    if (!pending) return
    setPending(null)
    await attempt(async () => {
      await importBackup(pending.backup)
      showToast(t.restored)
    })
  }

  return (
    <Group title={t.title} id="backup">
      <Row title={t.download} detail={`${t.downloadHelp} ${last ? t.last(formatDate(last)) : t.never}`}>
        <Button variant="primary" disabled={busy} onClick={() => void download()}>
          {t.downloadAction}
        </Button>
      </Row>
      <Row title={t.restore} detail={t.restoreHelp}>
        <Button disabled={busy} onClick={() => input.current?.click()}>
          {t.choose}
        </Button>
        <input ref={input} type="file" accept=".zip,application/zip" aria-label={t.restore} onChange={(e) => void choose(e)} className="hidden" />
        {problem && (
          <p role="alert" className="w-full text-sm text-danger">
            {problem}
          </p>
        )}
      </Row>
      <Dialog
        open={pending !== null} onClose={() => setPending(null)} title={t.confirmTitle}
        description={pending ? t.from(formatDate(pending.backup.manifest.exportedAt)) : undefined}
      >
        {pending && (
          <div className="grid gap-5 p-1">
            <ul className="grid list-disc gap-1.5 pl-5">
              {(['added', 'replaced', 'kept', 'same'] as const)
                .filter((k) => pending.plan[k] > 0 || k === 'added')
                .map((k) => (
                  <li key={k}>{t.plan[k](pending.plan[k])}</li>
                ))}
            </ul>
            <div className="flex justify-end gap-3">
              <Button onClick={() => setPending(null)}>{strings.common.cancel}</Button>
              <Button variant="primary" onClick={() => void restore()}>
                {t.restoreAction}
              </Button>
            </div>
          </div>
        )}
      </Dialog>
    </Group>
  )
}
