import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { useLocation } from 'react-router'
import { formatBytes, protectStorage, readStorage, type StorageInfo } from '@/data/device'
import { settings } from '@/data/repos/settings'
import { strings } from '@/strings/en'
import { Button } from '@/ui/button'
import { Choice } from '@/ui/choice'
import { Switch } from '@/ui/switch'
import { BackupGroup } from './backup-group'
import { Group, Row } from './rows'

const t = strings.settings
const sizes = (['small', 'medium', 'large'] as const).map((value) => ({ value, label: t.textSizes[value] }))

/** True once the service worker controls the page and has stored the app's files. */
function useOfflineReady() {
  const [ready, setReady] = useState(false)
  useEffect(() => {
    let active = true
    void navigator.serviceWorker?.ready.then(() => active && setReady(true))
    return () => {
      active = false
    }
  }, [])
  return ready
}

export function SettingsPage() {
  const current = useLiveQuery(() => settings.get())
  const [storage, setStorage] = useState<StorageInfo>()
  const [refused, setRefused] = useState(false)
  const offlineReady = useOfflineReady()

  useEffect(() => {
    void readStorage().then(setStorage)
  }, [])

  const { hash } = useLocation()
  const loaded = current !== undefined
  useEffect(() => {
    if (loaded && hash) document.getElementById(hash.slice(1))?.scrollIntoView()
  }, [loaded, hash])

  async function protect() {
    setRefused(!(await protectStorage()))
    setStorage(await readStorage())
  }

  if (!current) return null

  const protection =
    storage?.isProtected === null
      ? t.protectionUnknown
      : storage?.isProtected
        ? t.protectionOn
        : refused
          ? t.protectionRefused
          : t.protectionOff

  return (
    <div className="max-w-4xl">
      <h1 className="font-serif text-3xl md:text-4xl">{t.title}</h1>

      <Group title={t.display}>
        <Row title={t.textSize}>
          <Choice label={t.textSize} value={current.textSize} options={sizes} onChange={(v) => void settings.set('textSize', v)} />
        </Row>
        <Row title={t.reduceMotion} detail={t.reduceMotionHelp}>
          <Switch
            aria-label={t.reduceMotion}
            checked={current.reduceMotion}
            onCheckedChange={(v) => void settings.set('reduceMotion', v)}
          />
        </Row>
      </Group>

      <BackupGroup />

      <Group title={t.device}>
        {storage && (
          <>
            <Row title={t.protection} detail={protection}>
              {storage.isProtected === false && (
                <Button variant="primary" onClick={() => void protect()}>
                  {t.protect}
                </Button>
              )}
            </Row>
            <Row title={t.used} detail={storage.usedBytes === null ? t.usedUnknown : formatBytes(storage.usedBytes)} />
          </>
        )}
        <Row title={t.offlineUse} detail={offlineReady ? t.offlineReady : t.offlineNotReady} />
      </Group>

      <Group title={t.about}>
        <Row title={t.version} detail={__APP_VERSION__} />
      </Group>
    </div>
  )
}
