/**
 * Premier lancement : bienvenue → prénoms → qui utilise ce téléphone → comptes.
 * Rien n'est écrit en base avant « Terminer » : on peut revenir en arrière librement.
 */
import { useState } from 'react'
import { ChevronLeft, Landmark, Lock, Plus, Smartphone, Trash2, WifiOff } from 'lucide-react'
import { Segmented } from '../../components/ui/Segmented'
import { MoneyRow, TextRow } from '../../components/ui/Form'
import { DEFAULT_ACCOUNTS } from '../../data/defaults'
import { completeOnboarding } from '../../data/setup'
import { requestPersistentStorage } from '../../lib/pwa'
import { RestoreBackup } from '../reglages/Sauvegarde'
import { lazy, Suspense } from 'react'
const JoinSpace = lazy(() => import('../reglages/Synchro').then((m) => ({ default: m.JoinSpace })))
import { usePersons } from '../../data/hooks'
import { setCurrentPersonId } from '../../data/device'

interface DraftAccount {
  key: number
  name: string
  bank: string
  owner: 0 | 1
  balanceCents: number | null
  balanceValid: boolean
}

const STEPS = 4

export function Onboarding() {
  const [mode, setMode] = useState<'new' | 'restore' | 'join'>('new')
  if (mode !== 'new') return <RestoreOnboarding via={mode} onCancel={() => setMode('new')} />
  return <NewOnboarding onRestore={() => setMode('restore')} onJoin={() => setMode('join')} />
}

/**
 * Nouveau téléphone, données existantes : rejoindre l'espace du couple (synchro) ou restaurer
 * une sauvegarde, puis choisir qui utilise ce téléphone.
 */
function RestoreOnboarding({ via, onCancel }: { via: 'restore' | 'join'; onCancel: () => void }) {
  const [restored, setRestored] = useState(false)
  const persons = usePersons()
  const [me, setMe] = useState<string | null>(null)
  return (
    <main className="onboarding">
      <div className="onboarding-top">
        <button className="icon-button sheet-back" onClick={onCancel} aria-label="Retour">
          <ChevronLeft size={22} strokeWidth={2} />
        </button>
        <span />
        <span style={{ width: 44 }} />
      </div>
      <div key={restored ? 'who' : 'file'} className="onboarding-body">
        {!restored ? (
          <>
            {via === 'join' ? (
              <>
                <header className="onboarding-title">
                  <h1>Rejoindre mon couple</h1>
                  <p>Scannez le QR code affiché sur l'autre iPhone (Réglages › Synchro), ou saisissez la phrase de récupération.</p>
                </header>
                <Suspense fallback={null}>
                  <JoinSpace withLocalData={false} onJoined={() => setRestored(true)} />
                </Suspense>
              </>
            ) : (
              <>
                <header className="onboarding-title">
                  <h1>Restaurer une sauvegarde</h1>
                  <p>Choisissez le fichier de sauvegarde et saisissez son mot de passe.</p>
                </header>
                <RestoreBackup onRestored={() => setRestored(true)} />
              </>
            )}
          </>
        ) : persons && persons.length > 0 ? (
          <>
            <header className="onboarding-title">
              <h1>Qui utilise ce téléphone ?</h1>
              <p>Vos données sont là. Les dépenses saisies ici lui seront attribuées.</p>
            </header>
            <div className="choice-list" role="radiogroup">
              {persons.map((p) => (
                <button
                  key={p.id}
                  role="radio"
                  aria-checked={me === p.id}
                  className={`choice glass${me === p.id ? ' is-selected' : ''}`}
                  onClick={() => setMe(p.id)}
                >
                  <span className="avatar">{p.name.charAt(0).toUpperCase()}</span>
                  <strong>{p.name}</strong>
                </button>
              ))}
            </div>
            <div className="onboarding-actions">
              <button
                className="btn btn-primary btn-block"
                disabled={!me}
                onClick={async () => {
                  if (!me) return
                  await setCurrentPersonId(me)
                  void requestPersistentStorage()
                }}
              >
                Terminer
              </button>
            </div>
          </>
        ) : (
          <p className="form-error">Cette sauvegarde ne contient aucune personne.</p>
        )}
      </div>
    </main>
  )
}

function NewOnboarding({ onRestore, onJoin }: { onRestore: () => void; onJoin: () => void }) {
  const [step, setStep] = useState(0)
  const [dir, setDir] = useState<'fwd' | 'back'>('fwd')
  const [names, setNames] = useState<[string, string]>(['', ''])
  const [me, setMe] = useState<0 | 1 | null>(null)
  const [accounts, setAccounts] = useState<DraftAccount[]>(
    DEFAULT_ACCOUNTS.map((a, i) => ({ key: i, ...a, owner: 0, balanceCents: null, balanceValid: true })),
  )
  const [saving, setSaving] = useState(false)

  const go = (n: number) => {
    setDir(n > step ? 'fwd' : 'back')
    setStep(n)
  }
  const label = (i: 0 | 1) => names[i].trim() || (i === 0 ? 'Personne 1' : 'Personne 2')
  const patchAccount = (key: number, patch: Partial<DraftAccount>) =>
    setAccounts((list) => list.map((a) => (a.key === key ? { ...a, ...patch } : a)))

  const accountsOk = accounts.length > 0 && accounts.every((a) => a.name.trim() && a.balanceValid)

  const finish = async () => {
    if (me === null || !accountsOk) return
    setSaving(true)
    try {
      await completeOnboarding({
        names,
        me,
        accounts: accounts.map((a) => ({
          name: a.name,
          bank: a.bank || a.name,
          owner: a.owner,
          balanceCents: a.balanceCents,
        })),
      })
      void requestPersistentStorage()
    } catch (e) {
      setSaving(false)
      alert(`L'enregistrement a échoué : ${(e as Error).message}`)
    }
  }

  return (
    <main className="onboarding">
      <div className="onboarding-top">
        {step > 0 ? (
          <button className="icon-button sheet-back" onClick={() => go(step - 1)} aria-label="Retour">
            <ChevronLeft size={22} strokeWidth={2} />
          </button>
        ) : (
          <span style={{ width: 44 }} />
        )}
        <div className="dots" role="img" aria-label={`Étape ${step + 1} sur ${STEPS}`}>
          {Array.from({ length: STEPS }, (_, i) => (
            <span key={i} className={i === step ? 'is-active' : ''} />
          ))}
        </div>
        <span style={{ width: 44 }} />
      </div>

      <div key={step} className={`onboarding-body ${dir === 'back' ? 'is-back' : ''}`}>
        {step === 0 && (
          <>
            <div className="onboarding-hero">
              <img className="onboarding-logo" src={`${import.meta.env.BASE_URL}icon-192.png`} alt="" />
              <h1>Money Check</h1>
              <p>Le budget du couple, en un coup d'œil.</p>
            </div>
            <div className="list glass">
              <div className="row">
                <span className="row-icon" style={{ background: 'var(--positive)' }}>
                  <Lock size={17} strokeWidth={2} />
                </span>
                <span className="row-label">
                  Privé
                  <span className="row-sub">Vos données restent dans vos téléphones.</span>
                </span>
              </div>
              <div className="row">
                <span className="row-icon" style={{ background: '#8e7cf6' }}>
                  <WifiOff size={17} strokeWidth={2} />
                </span>
                <span className="row-label">
                  Hors ligne
                  <span className="row-sub">Tout fonctionne sans connexion.</span>
                </span>
              </div>
              <div className="row">
                <span className="row-icon" style={{ background: '#f59e0b' }}>
                  <Smartphone size={17} strokeWidth={2} />
                </span>
                <span className="row-label">
                  À deux
                  <span className="row-sub">Le second téléphone vous rejoindra plus tard par QR code.</span>
                </span>
              </div>
            </div>
            <div className="onboarding-actions">
              <button className="btn btn-primary btn-block" onClick={() => go(1)}>
                Commencer
              </button>
              <button className="btn btn-secondary btn-block" onClick={onJoin}>
                Rejoindre mon couple
              </button>
              <button className="btn btn-secondary btn-block" onClick={onRestore}>
                Restaurer une sauvegarde
              </button>
            </div>
          </>
        )}

        {step === 1 && (
          <>
            <header className="onboarding-title">
              <h1>Vos prénoms</h1>
              <p>Pour savoir qui saisit quoi et voir la part de chacun.</p>
            </header>
            <div className="list glass">
              <TextRow
                label="Personne 1"
                value={names[0]}
                placeholder="Prénom"
                autoFocus
                onChange={(v) => setNames([v, names[1]])}
              />
              <TextRow
                label="Personne 2"
                value={names[1]}
                placeholder="Prénom"
                onChange={(v) => setNames([names[0], v])}
              />
            </div>
            <div className="onboarding-actions">
              <button
                className="btn btn-primary btn-block"
                disabled={!names[0].trim() || !names[1].trim()}
                onClick={() => go(2)}
              >
                Continuer
              </button>
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <header className="onboarding-title">
              <h1>Qui utilise ce téléphone ?</h1>
              <p>Les dépenses saisies ici lui seront attribuées par défaut.</p>
            </header>
            <div className="choice-list" role="radiogroup">
              {([0, 1] as const).map((i) => (
                <button
                  key={i}
                  role="radio"
                  aria-checked={me === i}
                  className={`choice glass${me === i ? ' is-selected' : ''}`}
                  onClick={() => setMe(i)}
                >
                  <span className="avatar">{label(i).charAt(0).toUpperCase()}</span>
                  <strong>{label(i)}</strong>
                </button>
              ))}
            </div>
            <div className="onboarding-actions">
              <button className="btn btn-primary btn-block" disabled={me === null} onClick={() => go(3)}>
                Continuer
              </button>
            </div>
          </>
        )}

        {step === 3 && (
          <>
            <header className="onboarding-title">
              <h1>Vos comptes</h1>
              <p>Le solde est facultatif : il sert aux alertes « compte juste ». Tout reste modifiable.</p>
            </header>
            {accounts.map((a) => (
              <div key={a.key} className="list glass">
                <div className="row">
                  <span className="row-icon">
                    <Landmark size={17} strokeWidth={2} />
                  </span>
                  <input
                    className="row-input row-input-title"
                    value={a.name}
                    placeholder="Nom du compte"
                    maxLength={40}
                    onChange={(e) => patchAccount(a.key, { name: e.target.value })}
                  />
                  <button
                    className="icon-button"
                    style={{ background: 'transparent', color: 'var(--danger)' }}
                    aria-label={`Retirer ${a.name}`}
                    onClick={() => setAccounts((l) => l.filter((x) => x.key !== a.key))}
                  >
                    <Trash2 size={18} strokeWidth={1.8} />
                  </button>
                </div>
                <div className="row">
                  <span className="row-label">Titulaire</span>
                  <div style={{ flex: 1.4 }}>
                    <Segmented
                      label="Titulaire"
                      value={String(a.owner)}
                      onChange={(v) => patchAccount(a.key, { owner: Number(v) as 0 | 1 })}
                      options={[
                        { value: '0', label: label(0) },
                        { value: '1', label: label(1) },
                      ]}
                    />
                  </div>
                </div>
                <MoneyRow
                  label="Solde actuel"
                  cents={a.balanceCents}
                  placeholder="Facultatif"
                  allowNegative
                  onChange={(c, ok) => patchAccount(a.key, { balanceCents: c, balanceValid: ok })}
                />
              </div>
            ))}
            <button
              className="text-button"
              onClick={() =>
                setAccounts((l) => [
                  ...l,
                  { key: Date.now(), name: '', bank: '', owner: 0, balanceCents: null, balanceValid: true },
                ])
              }
            >
              <Plus size={18} strokeWidth={2} /> Ajouter un compte
            </button>
            <div className="onboarding-actions">
              <button className="btn btn-primary btn-block" disabled={!accountsOk || saving} onClick={finish}>
                Terminer
              </button>
            </div>
          </>
        )}
      </div>
    </main>
  )
}
