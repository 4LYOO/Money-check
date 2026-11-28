/**
 * Export d'une sauvegarde chiffrée et restauration.
 * L'export se fait en deux temps (préparer, puis partager) : iOS n'autorise le partage
 * qu'en réponse directe à un toucher, et le chiffrement prend un instant.
 */
import { useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { FileUp, Lock, Share, ShieldCheck } from 'lucide-react'
import { Group } from '../../components/ui/Form'
import { backupFileName, BACKUP_KEYS, createBackup, markBackupDone, MIN_PASSPHRASE, restoreBackup } from '../../data/backup'
import { db } from '../../data/db'
import type { MergeStats } from '../../data/merge'
import { requestFullPush, syncNow } from '../../sync/engine'

const dateFmt = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })

export function useLastBackup() {
  return useLiveQuery(async () => ((await db.device.get(BACKUP_KEYS.LAST_BACKUP_KEY))?.value as string | undefined) ?? null)
}

export function lastBackupLabel(at: string | null | undefined) {
  if (!at) return 'Jamais'
  return dateFmt.format(new Date(at))
}

function PasswordRow(props: { label: string; value: string; onChange: (v: string) => void; autoComplete: string; autoFocus?: boolean }) {
  return (
    <label className="row">
      <span className="row-label">{props.label}</span>
      <input
        className="row-input"
        type="password"
        value={props.value}
        autoComplete={props.autoComplete}
        autoFocus={props.autoFocus}
        autoCapitalize="off"
        autoCorrect="off"
        spellCheck={false}
        placeholder="Mot de passe"
        onChange={(e) => props.onChange(e.target.value)}
      />
    </label>
  )
}

export function ExportBackup() {
  const last = useLastBackup()
  const [pass, setPass] = useState('')
  const [confirmPass, setConfirmPass] = useState('')
  const [state, setState] = useState<'idle' | 'working' | 'ready' | 'done'>('idle')
  const [file, setFile] = useState<{ file: File; url: string; counts: number } | null>(null)
  const [error, setError] = useState<string | null>(null)

  const tooShort = pass.length > 0 && pass.length < MIN_PASSPHRASE
  const mismatch = confirmPass.length > 0 && pass !== confirmPass
  const valid = pass.length >= MIN_PASSPHRASE && pass === confirmPass

  const prepare = async () => {
    setError(null)
    setState('working')
    try {
      const { text, counts } = await createBackup(pass, __APP_VERSION__)
      const f = new File([text], backupFileName(), { type: 'application/json' })
      setFile({ file: f, url: URL.createObjectURL(f), counts })
      setState('ready')
    } catch (e) {
      setError((e as Error).message)
      setState('idle')
    }
  }

  const share = async () => {
    if (!file) return
    const data = { files: [file.file], title: 'Sauvegarde Money Check' }
    try {
      if (navigator.canShare?.(data)) {
        await navigator.share(data)
      } else {
        // Pas de partage de fichier : téléchargement classique
        const a = document.createElement('a')
        a.href = file.url
        a.download = file.file.name
        a.click()
      }
      await markBackupDone()
      setState('done')
    } catch (e) {
      // Partage annulé par l'utilisateur : rien à signaler
      if ((e as Error).name !== 'AbortError') setError(`Partage impossible : ${(e as Error).message}`)
    }
  }

  return (
    <>
      <div className="glass card backup-intro">
        <span className="row-icon" style={{ background: 'var(--positive)' }}>
          <Lock size={18} strokeWidth={2} />
        </span>
        <p>
          Toutes vos données dans un seul fichier <strong>chiffré</strong>, à ranger où vous voulez (Fichiers, iCloud
          Drive, AirDrop…). Sans le mot de passe, personne ne peut le lire.
        </p>
      </div>

      {state === 'idle' || state === 'working' ? (
        <>
          <Group
            title="Mot de passe de la sauvegarde"
            footer={
              tooShort
                ? `${MIN_PASSPHRASE} caractères minimum.`
                : mismatch
                  ? 'Les deux mots de passe sont différents.'
                  : "Notez-le bien : un mot de passe oublié rend la sauvegarde illisible, et personne ne peut le retrouver."
            }
          >
            <PasswordRow label="Mot de passe" value={pass} onChange={setPass} autoComplete="new-password" autoFocus />
            <PasswordRow label="Confirmer" value={confirmPass} onChange={setConfirmPass} autoComplete="new-password" />
          </Group>
          <button className="btn btn-primary btn-block" disabled={!valid || state === 'working'} onClick={prepare}>
            {state === 'working' ? 'Chiffrement…' : 'Préparer la sauvegarde'}
          </button>
        </>
      ) : (
        <div className="glass card backup-ready">
          <ShieldCheck size={30} strokeWidth={1.6} />
          <strong>{state === 'done' ? 'Sauvegarde enregistrée' : 'Sauvegarde prête'}</strong>
          <p>
            {file?.counts} éléments chiffrés · {file?.file.name}
          </p>
          <button className="btn btn-primary btn-block" onClick={share}>
            <Share size={18} strokeWidth={2} /> {state === 'done' ? 'Enregistrer une autre copie' : 'Enregistrer ou partager'}
          </button>
        </div>
      )}
      {error && <p className="form-error">{error}</p>}
      <p className="group-footer">Dernière sauvegarde depuis ce téléphone : {lastBackupLabel(last)}.</p>
    </>
  )
}

/** Restauration : choisir le fichier, saisir le mot de passe, fusionner. */
export function RestoreBackup({ onRestored }: { onRestored?: (stats: MergeStats) => void }) {
  const input = useRef<HTMLInputElement>(null)
  const [text, setText] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [pass, setPass] = useState('')
  const [working, setWorking] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<(MergeStats & { createdAt: string }) | null>(null)

  const restore = async () => {
    if (!text) return
    setWorking(true)
    setError(null)
    try {
      const r = await restoreBackup(text, pass)
      await requestFullPush()
      void syncNow()
      setResult(r)
      onRestored?.(r)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setWorking(false)
    }
  }

  if (result) {
    return (
      <div className="glass card backup-ready">
        <ShieldCheck size={30} strokeWidth={1.6} />
        <strong>Sauvegarde restaurée</strong>
        <p>
          Sauvegarde du {dateFmt.format(new Date(result.createdAt))} : {result.added} élément{result.added > 1 ? 's' : ''} ajouté
          {result.added > 1 ? 's' : ''}, {result.updated} mis à jour, {result.unchanged} déjà à jour.
        </p>
      </div>
    )
  }

  return (
    <>
      <div className="glass card backup-intro">
        <span className="row-icon" style={{ background: '#2ea4d8' }}>
          <FileUp size={18} strokeWidth={2} />
        </span>
        <p>
          Les données de la sauvegarde sont <strong>fusionnées</strong> avec celles du téléphone : pour chaque élément, la
          version la plus récente est gardée. Rien de plus récent n'est écrasé.
        </p>
      </div>
      <input
        ref={input}
        type="file"
        accept=".json,application/json"
        hidden
        onChange={async (e) => {
          const f = e.target.files?.[0]
          if (!f) return
          setName(f.name)
          setText(await f.text())
          setError(null)
        }}
      />
      <Group>
        <button className="row row-button" onClick={() => input.current?.click()}>
          <span className="row-label">Fichier</span>
          <span className="row-value">{name || 'Choisir…'}</span>
        </button>
        <PasswordRow label="Mot de passe" value={pass} onChange={setPass} autoComplete="current-password" />
      </Group>
      <button className="btn btn-primary btn-block" disabled={!text || !pass || working} onClick={restore}>
        {working ? 'Déchiffrement…' : 'Restaurer'}
      </button>
      {error && <p className="form-error">{error}</p>}
    </>
  )
}
