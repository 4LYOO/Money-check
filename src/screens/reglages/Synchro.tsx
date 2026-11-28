/**
 * Synchro (Réglages) : création de l'espace du couple, appairage par QR code ou phrase
 * de récupération, état de la synchro.
 */
import { useCallback, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { CloudOff, KeyRound, QrCode as QrIcon, RefreshCw, ShieldCheck, Smartphone } from 'lucide-react'
import { PhraseGrid, PhraseInput } from '../../components/sync/Phrase'
import { QrCode } from '../../components/sync/QrCode'
import { QrScanner } from '../../components/sync/QrScanner'
import { Group } from '../../components/ui/Form'
import { db } from '../../data/db'
import { createSpace, joinSpace, leaveSpace, syncNow, SYNC_KEYS, type SyncStatus } from '../../sync/engine'
import { keyToPhrase, newSpaceKey, normalizeRelayUrl, pairingPayload, parsePairingPayload, phraseToKey, type SpaceInfo } from '../../sync/space'

/** Adresse du relais proposée par défaut (définie au build), modifiable. */
export const DEFAULT_RELAY = (import.meta.env.VITE_RELAY_URL as string | undefined) ?? ''

export function useSyncState() {
  return useLiveQuery(async () => {
    const [space, status] = await Promise.all([db.device.get(SYNC_KEYS.space), db.device.get(SYNC_KEYS.status)])
    return {
      space: (space?.value as (SpaceInfo & { pairedAt: string }) | undefined) ?? null,
      status: (status?.value as SyncStatus | undefined) ?? null,
    }
  })
}

export function syncLabel(s: { space: unknown; status: SyncStatus | null } | undefined) {
  if (!s?.space) return 'Désactivée'
  if (!s.status) return 'En attente'
  if (!s.status.ok) return 'Erreur'
  return relTime(s.status.at)
}

function relTime(iso: string) {
  const min = Math.round((Date.now() - new Date(iso).getTime()) / 60000)
  if (min < 1) return "À l'instant"
  if (min < 60) return `Il y a ${min} min`
  const h = Math.round(min / 60)
  if (h < 24) return `Il y a ${h} h`
  return new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })
}

function RelayRow({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <label className="row">
      <span className="row-label">Relais</span>
      <input
        className="row-input"
        type="url"
        inputMode="url"
        value={value}
        placeholder="https://…workers.dev"
        autoCapitalize="off"
        autoCorrect="off"
        spellCheck={false}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  )
}

/** Écran d'appairage du premier téléphone : QR code + phrase de récupération. */
function PairingDisplay({ rawKey, relayUrl, onDone }: { rawKey: Uint8Array; relayUrl: string; onDone: () => void }) {
  const [noted, setNoted] = useState(false)
  const [showPhrase, setShowPhrase] = useState(false)
  return (
    <>
      <div className="glass card pairing">
        <strong>Sur l'autre iPhone</strong>
        <p>Ouvrez Money Check, puis « Rejoindre mon couple » (ou Réglages › Synchro) et scannez ce code.</p>
        <QrCode text={pairingPayload(relayUrl, rawKey)} />
        <p className="pairing-warning">Ce code donne accès à vos données : ne le montrez qu'à votre partenaire.</p>
      </div>
      <Group
        title="Phrase de récupération"
        footer="Notez ces 24 mots sur papier et rangez-les en lieu sûr. Ils permettent de retrouver l'accès si un téléphone est perdu. Ils ne seront plus affichés ensuite."
      >
        {showPhrase ? (
          <div className="row" style={{ display: 'block' }}>
            <PhraseGrid words={keyToPhrase(rawKey)} />
          </div>
        ) : (
          <button className="row row-button" onClick={() => setShowPhrase(true)}>
            <span className="row-icon" style={{ background: '#f59e0b' }}>
              <KeyRound size={17} strokeWidth={2} />
            </span>
            <span className="row-label">Afficher la phrase</span>
          </button>
        )}
        {showPhrase && (
          <label className="row">
            <span className="row-label">J'ai noté la phrase</span>
            <input type="checkbox" role="switch" className="switch" checked={noted} onChange={(e) => setNoted(e.target.checked)} />
          </label>
        )}
      </Group>
      <button className="btn btn-primary btn-block" disabled={!noted} onClick={onDone}>
        Terminer
      </button>
    </>
  )
}

/**
 * Rejoindre un espace : QR code ou phrase. Utilisé dans les Réglages et au premier lancement.
 * `withLocalData` : envoyer aussi les données déjà présentes sur ce téléphone.
 */
export function JoinSpace({ withLocalData, onJoined }: { withLocalData: boolean; onJoined: () => void }) {
  const [mode, setMode] = useState<'scan' | 'phrase'>('scan')
  const [phrase, setPhrase] = useState('')
  const [relay, setRelay] = useState(DEFAULT_RELAY)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const join = useCallback(
    async (rawKey: Uint8Array<ArrayBuffer>, relayUrl: string) => {
      setBusy(true)
      setError(null)
      try {
        const st = await joinSpace(rawKey, relayUrl, withLocalData)
        if (st && !st.ok) throw new Error(st.error ?? 'Synchro impossible')
        onJoined()
      } catch (e) {
        setError(e instanceof TypeError ? 'Relais injoignable. Vérifiez la connexion et l’adresse du relais.' : (e as Error).message)
        setBusy(false)
      }
    },
    [withLocalData, onJoined],
  )

  const onScan = useCallback(
    (text: string) => {
      try {
        const p = parsePairingPayload(text)
        void join(p.rawKey, p.relayUrl)
      } catch (e) {
        setError((e as Error).message)
      }
    },
    [join],
  )

  return (
    <>
      <div className="segmented" role="radiogroup" aria-label="Méthode">
        <div className="segmented-thumb" style={{ width: 'calc((100% - 6px) / 2)', transform: `translateX(${mode === 'scan' ? 0 : 100}%)` }} />
        <button role="radio" aria-checked={mode === 'scan'} onClick={() => setMode('scan')}>
          <QrIcon size={16} strokeWidth={1.8} /> QR code
        </button>
        <button role="radio" aria-checked={mode === 'phrase'} onClick={() => setMode('phrase')}>
          <KeyRound size={16} strokeWidth={1.8} /> Phrase
        </button>
      </div>
      {busy ? (
        <div className="glass card backup-ready">
          <RefreshCw size={28} className="spin" />
          <strong>Récupération des données…</strong>
        </div>
      ) : mode === 'scan' ? (
        <>
          <QrScanner onResult={onScan} />
          <p className="group-footer">Visez le QR code affiché sur le téléphone de votre partenaire.</p>
        </>
      ) : (
        <>
          <PhraseInput value={phrase} onChange={setPhrase} />
          <div className="list glass">
            <RelayRow value={relay} onChange={setRelay} />
          </div>
          <button
            className="btn btn-primary btn-block"
            onClick={() => {
              try {
                void join(phraseToKey(phrase), normalizeRelayUrl(relay))
              } catch (e) {
                setError((e as Error).message)
              }
            }}
          >
            Rejoindre
          </button>
        </>
      )}
      {error && <p className="form-error">{error}</p>}
    </>
  )
}

export function Synchro() {
  const state = useSyncState()
  const [view, setView] = useState<'home' | 'join'>('home')
  const [relay, setRelay] = useState(DEFAULT_RELAY)
  const [pairing, setPairing] = useState<{ rawKey: Uint8Array; relayUrl: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!state) return null

  if (pairing) return <PairingDisplay {...pairing} onDone={() => setPairing(null)} />

  if (state.space) {
    const st = state.status
    return (
      <>
        <div className="glass card sync-status">
          <span className="row-icon" style={{ background: st && !st.ok ? 'var(--warning)' : 'var(--positive)' }}>
            {st && !st.ok ? <CloudOff size={18} strokeWidth={2} /> : <ShieldCheck size={18} strokeWidth={2} />}
          </span>
          <div>
            <strong>{st && !st.ok ? 'Synchro en échec' : 'Synchro chiffrée activée'}</strong>
            <p>
              {st ? (st.ok ? `Dernière synchro : ${relTime(st.at).toLowerCase()}` : st.error) : 'Première synchro en attente.'}
            </p>
          </div>
        </div>
        <button
          className="btn btn-primary btn-block"
          disabled={busy}
          onClick={async () => {
            setBusy(true)
            await syncNow()
            setBusy(false)
          }}
        >
          <RefreshCw size={18} strokeWidth={2} className={busy ? 'spin' : undefined} /> Synchroniser maintenant
        </button>
        <Group footer="La synchro se lance à l'ouverture de l'appli, après chaque saisie et au retour sur l'appli (iOS ne permet pas la synchro en arrière-plan).">
          <div className="row">
            <span className="row-label">Relais</span>
            <span className="row-value" style={{ fontSize: 13, wordBreak: 'break-all' }}>
              {state.space.relayUrl.replace(/^https?:\/\//, '')}
            </span>
          </div>
          <div className="row">
            <span className="row-label">Appairé le</span>
            <span className="row-value">{new Date(state.space.pairedAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}</span>
          </div>
        </Group>
        <p className="group-footer">
          Pour ajouter un téléphone plus tard (ou après une perte), utilisez la phrase de récupération : sur le nouveau téléphone,
          « Rejoindre mon couple » puis « Phrase ».
        </p>
        <button
          className="btn btn-danger btn-block"
          onClick={async () => {
            if (!confirm('Ce téléphone quitte l’espace : il ne sera plus synchronisé. Ses données restent sur le téléphone. Continuer ?')) return
            await leaveSpace()
          }}
        >
          Quitter l'espace sur ce téléphone
        </button>
      </>
    )
  }

  if (view === 'join') {
    return (
      <>
        <JoinSpace withLocalData onJoined={() => setView('home')} />
        <button className="btn btn-secondary btn-block" onClick={() => setView('home')}>
          Annuler
        </button>
      </>
    )
  }

  return (
    <>
      <div className="glass card backup-intro">
        <span className="row-icon" style={{ background: 'var(--positive)' }}>
          <Smartphone size={18} strokeWidth={2} />
        </span>
        <p>
          Partagez les données entre vos deux iPhone. Elles sont <strong>chiffrées sur le téléphone</strong> avant d'être
          envoyées au relais : le relais ne peut pas les lire, et la clé ne passe jamais par lui.
        </p>
      </div>
      <Group title="Premier téléphone" footer="Adresse de votre relais Cloudflare (voir le guide d’installation).">
        <RelayRow value={relay} onChange={setRelay} />
      </Group>
      <button
        className="btn btn-primary btn-block"
        disabled={busy || !relay}
        onClick={async () => {
          setBusy(true)
          setError(null)
          try {
            const relayUrl = normalizeRelayUrl(relay)
            const rawKey = newSpaceKey()
            const st = await createSpace(rawKey, relayUrl)
            if (st && !st.ok) throw new Error(st.error ?? 'Synchro impossible')
            setPairing({ rawKey, relayUrl })
          } catch (e) {
            setError(e instanceof TypeError ? 'Relais injoignable. Vérifiez la connexion et l’adresse du relais.' : (e as Error).message)
          } finally {
            setBusy(false)
          }
        }}
      >
        {busy ? 'Création…' : "Créer l'espace du couple"}
      </button>
      {error && <p className="form-error">{error}</p>}
      <Group title="Second téléphone">
        <button className="row row-button" onClick={() => setView('join')}>
          <span className="row-icon">
            <QrIcon size={17} strokeWidth={2} />
          </span>
          <span className="row-label">
            Rejoindre un espace existant
            <span className="row-sub">Par QR code ou phrase de récupération</span>
          </span>
        </button>
      </Group>
    </>
  )
}
