/**
 * Import CSV (La Banque Postale, Revolut, CIC, ou autre) :
 * fichier → (colonnes si format inconnu) → écran de validation → résumé.
 */
import { useMemo, useRef, useState } from 'react'
import { CheckSquare, FileSpreadsheet, Square } from 'lucide-react'
import { Group } from '../../components/ui/Form'
import { applyImport, buildPreview, type ImportLine, type ImportResult, type LineStatus } from '../../data/importer'
import { useAccounts, useCategoryTree } from '../../data/hooks'
import type { Account, NeedOrWant } from '../../data/types'
import { BANK_LABELS, parseStatement, UnknownFormatError, type BankId, type Mapping, type ParsedStatement } from '../../import/banks'
import { decodeBytes } from '../../import/csv'
import { relativeDayLabel } from '../../lib/dates'
import { formatCents } from '../../lib/format'

const STATUS_LABEL: Record<LineStatus, string> = { nouvelle: 'Nouvelle', doublon: 'Doublon → fusion', ignoree: 'Ignorée' }
const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

/** Compte le plus probable pour une banque (nom ou banque du compte). */
function guessAccount(accounts: Account[], bank: BankId) {
  const word = { 'banque-postale': 'postale', revolut: 'revolut', cic: 'cic', autre: '¤' }[bank]
  return accounts.find((a) => fold(`${a.bank} ${a.name}`).includes(word)) ?? accounts[0]
}

export function ImportCsv() {
  const accounts = useAccounts()
  const tree = useCategoryTree()
  const input = useRef<HTMLInputElement>(null)
  const [text, setText] = useState<string | null>(null)
  const [fileName, setFileName] = useState('')
  const [unknown, setUnknown] = useState<string[][] | null>(null)
  const [manual, setManual] = useState<{ headerRow: number; mapping: Mapping } | undefined>(undefined)
  const [statement, setStatement] = useState<ParsedStatement | null>(null)
  const [accountId, setAccountId] = useState<string | null>(null)
  const [lines, setLines] = useState<ImportLine[]>([])
  const [selected, setSelected] = useState<Set<number>>(new Set())
  const [updateBalance, setUpdateBalance] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<ImportResult | null>(null)

  const prepare = async (st: ParsedStatement, accId: string) => {
    setStatement(st)
    setAccountId(accId)
    setLines(await buildPreview(st, accId))
    setSelected(new Set())
  }

  const load = async (t: string, opts: Parameters<typeof parseStatement>[1] = {}) => {
    setError(null)
    try {
      const st = parseStatement(t, opts)
      if (st.rows.length === 0) throw new Error('Aucune opération lisible dans ce fichier.')
      setUnknown(null)
      await prepare(st, accountId && opts.force ? accountId : guessAccount(accounts ?? [], st.bank)?.id ?? '')
    } catch (e) {
      if (e instanceof UnknownFormatError) setUnknown(e.rows)
      else setError((e as Error).message)
    }
  }

  if (!accounts || !tree) return null
  const account = accounts.find((a) => a.id === accountId) ?? null

  /* ---------- résumé ---------- */
  if (result) {
    return (
      <div className="glass card backup-ready">
        <FileSpreadsheet size={30} strokeWidth={1.6} />
        <strong>Import terminé</strong>
        <p>
          {result.created} dépense{result.created > 1 ? 's' : ''} ajoutée{result.created > 1 ? 's' : ''}, {result.merged} fusionnée
          {result.merged > 1 ? 's' : ''} avec une dépense existante, {result.ignored} ignorée{result.ignored > 1 ? 's' : ''}.
          {result.learned > 0 && ` ${result.learned} classement${result.learned > 1 ? 's' : ''} retenu${result.learned > 1 ? 's' : ''} pour les prochains imports.`}
          {result.balanceUpdated && ' Solde du compte mis à jour.'}
        </p>
        <button
          className="btn btn-secondary btn-block"
          onClick={() => {
            setResult(null)
            setStatement(null)
            setText(null)
            setLines([])
          }}
        >
          Importer un autre fichier
        </button>
      </div>
    )
  }

  /* ---------- choix du fichier ---------- */
  const filePicker = (
    <>
      <input
        ref={input}
        type="file"
        accept=".csv,.txt,text/csv,text/plain"
        hidden
        onChange={async (e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          if (!f) return
          const t = decodeBytes(new Uint8Array(await f.arrayBuffer()))
          setFileName(f.name)
          setText(t)
          setManual(undefined)
          await load(t)
        }}
      />
      <Group>
        <button className="row row-button" onClick={() => input.current?.click()}>
          <span className="row-icon" style={{ background: '#2ea4d8' }}>
            <FileSpreadsheet size={17} strokeWidth={2} />
          </span>
          <span className="row-label">Fichier CSV</span>
          <span className="row-value">{fileName || 'Choisir…'}</span>
        </button>
      </Group>
    </>
  )

  if (!statement) {
    return (
      <>
        <div className="glass card backup-intro">
          <span className="row-icon" style={{ background: '#2ea4d8' }}>
            <FileSpreadsheet size={18} strokeWidth={2} />
          </span>
          <p>
            Exportez le relevé au format <strong>CSV</strong> depuis l'appli ou le site de la banque (La Banque Postale,
            Revolut, CIC…), puis choisissez le fichier. Rien n'est envoyé : la lecture se fait sur le téléphone.
          </p>
        </div>
        {filePicker}
        {unknown && text && (
          <ManualMapping
            rows={unknown}
            onDone={(m) => {
              setManual(m)
              void load(text, { manual: m, force: 'autre' })
            }}
          />
        )}
        {error && <p className="form-error">{error}</p>}
      </>
    )
  }

  /* ---------- validation ---------- */
  const counts = { nouvelle: 0, doublon: 0, ignoree: 0 }
  for (const l of lines) counts[l.status]++
  const patch = (ns: number[], p: Partial<ImportLine>) =>
    setLines((ls) => ls.map((l) => (ns.includes(l.n) ? { ...l, ...p, ...(p.status && l.amountCents >= 0 ? { status: 'ignoree' as const } : {}) } : l)))
  const sel = [...selected]
  const toggle = (n: number) =>
    setSelected((s) => {
      const c = new Set(s)
      if (c.has(n)) c.delete(n)
      else c.add(n)
      return c
    })
  const debitNs = lines.filter((l) => l.amountCents < 0).map((l) => l.n)

  return (
    <>
      <Group footer={`${statement.rows.length} opérations lues${statement.rejected ? `, ${statement.rejected} ligne(s) illisible(s) ignorée(s)` : ''}.`}>
        <div className="row account-row">
          <span className="row-label">Banque</span>
          <div className="account-chips" role="radiogroup" aria-label="Banque">
            {(Object.keys(BANK_LABELS) as BankId[]).map((b) => (
              <button
                key={b}
                role="radio"
                aria-checked={statement.bank === b}
                onClick={() => text && void load(text, { force: b, manual })}
              >
                {BANK_LABELS[b]}
              </button>
            ))}
          </div>
        </div>
        <div className="row account-row">
          <span className="row-label">Compte</span>
          <div className="account-chips" role="radiogroup" aria-label="Compte">
            {accounts.map((a) => (
              <button key={a.id} role="radio" aria-checked={a.id === accountId} onClick={() => void prepare(statement, a.id)}>
                {a.name}
              </button>
            ))}
          </div>
        </div>
        {statement.balanceCents !== null && account && (
          <label className="row">
            <span className="row-label">
              Mettre le solde à jour
              <span className="row-sub">
                {account.name} : {formatCents(statement.balanceCents)}
              </span>
            </span>
            <input type="checkbox" role="switch" className="switch" checked={updateBalance} onChange={(e) => setUpdateBalance(e.target.checked)} />
          </label>
        )}
      </Group>

      <div className="import-summary">
        <span className="status-pill status-nouvelle">{counts.nouvelle} nouvelles</span>
        <span className="status-pill status-doublon">{counts.doublon} doublons</span>
        <span className="status-pill status-ignoree">{counts.ignoree} ignorées</span>
        <button className="text-button" onClick={() => setSelected(sel.length ? new Set() : new Set(debitNs))}>
          {sel.length ? 'Tout désélectionner' : 'Tout sélectionner'}
        </button>
      </div>

      <ul className="import-list">
        {lines.map((l) => (
          <ImportRow key={l.n} line={l} tree={tree} selected={selected.has(l.n)} onToggle={() => toggle(l.n)} onChange={(p) => patch([l.n], p)} />
        ))}
      </ul>

      {sel.length > 0 && (
        <div className="bulk-bar glass-float">
          <span className="bulk-count">{sel.length} sélectionnée{sel.length > 1 ? 's' : ''}</span>
          <CategorySelect
            tree={tree}
            value={null}
            onChange={(categoryId, subcategoryId) => patch(sel, { categoryId, subcategoryId })}
            placeholder="Catégorie…"
          />
          <button className="chip-btn" onClick={() => patch(sel, { kind: 'besoin' })}>
            Besoin
          </button>
          <button className="chip-btn" onClick={() => patch(sel, { kind: 'envie' })}>
            Envie
          </button>
          <button className="chip-btn" onClick={() => patch(sel, { status: 'ignoree' })}>
            Ignorer
          </button>
          <button
            className="chip-btn"
            onClick={() => setLines((ls) => ls.map((l) => (sel.includes(l.n) && l.amountCents < 0 && !l.reason ? { ...l, status: l.duplicate ? 'doublon' : 'nouvelle' } : l)))}
          >
            Inclure
          </button>
        </div>
      )}

      {error && <p className="form-error">{error}</p>}
      <button
        className="btn btn-primary btn-block"
        disabled={busy || !account || counts.nouvelle + counts.doublon === 0}
        onClick={async () => {
          if (!account) return
          setBusy(true)
          try {
            setResult(await applyImport({ lines, account, bank: statement.bank, balanceCents: updateBalance ? statement.balanceCents : null }))
          } catch (e) {
            setError((e as Error).message)
          } finally {
            setBusy(false)
          }
        }}
      >
        {busy ? 'Import…' : `Importer ${counts.nouvelle} · fusionner ${counts.doublon}`}
      </button>
    </>
  )
}

/* ---------- une ligne de l'écran de validation ---------- */

function ImportRow(props: {
  line: ImportLine
  tree: NonNullable<ReturnType<typeof useCategoryTree>>
  selected: boolean
  onToggle: () => void
  onChange: (p: Partial<ImportLine>) => void
}) {
  const l = props.line
  const credit = l.amountCents >= 0
  const cycle = (): LineStatus => {
    const order: LineStatus[] = l.duplicate ? ['doublon', 'nouvelle', 'ignoree'] : ['nouvelle', 'ignoree']
    return order[(order.indexOf(l.status) + 1) % order.length]
  }
  return (
    <li className={`import-row glass${l.status === 'ignoree' ? ' is-ignored' : ''}`}>
      <div className="import-top">
        <button className="import-check" aria-label="Sélectionner" aria-pressed={props.selected} onClick={props.onToggle} disabled={credit}>
          {props.selected ? <CheckSquare size={20} strokeWidth={1.8} /> : <Square size={20} strokeWidth={1.8} />}
        </button>
        <span className="import-main">
          <span className="import-label">{l.label}</span>
          <span className="row-sub">
            {relativeDayLabel(l.date)}
            {l.reason ? ` · ${l.reason}` : ''}
            {l.duplicate ? ` · déjà saisie le ${relativeDayLabel(l.duplicate.date).toLowerCase()}${l.duplicate.merchant ? ` (${l.duplicate.merchant})` : ''}` : ''}
          </span>
        </span>
        <span className={`num import-amount${credit ? ' is-income' : ''}`}>
          {credit ? '+' : '−'}
          {formatCents(Math.abs(l.amountCents))}
        </span>
      </div>
      {!credit && (
        <div className="import-edit">
          <CategorySelect tree={props.tree} value={[l.categoryId, l.subcategoryId]} onChange={(categoryId, subcategoryId) => props.onChange({ categoryId, subcategoryId })} />
          <div className="kind-toggle" role="radiogroup" aria-label="Besoin ou Envie">
            {(['besoin', 'envie'] as NeedOrWant[]).map((k) => (
              <button key={k} role="radio" aria-checked={l.kind === k} className={`kind-mini kind-mini-${k}`} onClick={() => props.onChange({ kind: k })}>
                {k === 'besoin' ? 'Besoin' : 'Envie'}
              </button>
            ))}
          </div>
          <input className="import-merchant" value={l.merchant} aria-label="Commerçant" onChange={(e) => props.onChange({ merchant: e.target.value })} />
          <button className={`status-pill status-${l.status}`} onClick={() => props.onChange({ status: cycle() })} disabled={!!l.reason}>
            {STATUS_LABEL[l.status]}
          </button>
        </div>
      )}
    </li>
  )
}

/** Choix de catégorie natif (sélecteur iOS), sous-catégories comprises. */
function CategorySelect(props: {
  tree: NonNullable<ReturnType<typeof useCategoryTree>>
  value: [string, string | null] | null
  onChange: (categoryId: string, subcategoryId: string | null) => void
  placeholder?: string
}) {
  const options = useMemo(
    () =>
      props.tree
        .filter((c) => !c.hidden)
        .flatMap((c) => [
          { v: `${c.id}|`, label: c.name },
          ...c.subs.filter((s) => !s.hidden).map((s) => ({ v: `${c.id}|${s.id}`, label: `${c.name} › ${s.name}` })),
        ]),
    [props.tree],
  )
  const v = props.value ? `${props.value[0]}|${props.value[1] ?? ''}` : ''
  return (
    <select
      className="cat-select"
      value={v}
      aria-label="Catégorie"
      onChange={(e) => {
        if (!e.target.value) return
        const [c, s] = e.target.value.split('|')
        props.onChange(c, s || null)
      }}
    >
      {props.placeholder && <option value="">{props.placeholder}</option>}
      {options.map((o) => (
        <option key={o.v} value={o.v}>
          {o.label}
        </option>
      ))}
    </select>
  )
}

/* ---------- format inconnu : choix des colonnes ---------- */

function ManualMapping({ rows, onDone }: { rows: string[][]; onDone: (m: { headerRow: number; mapping: Mapping }) => void }) {
  const [headerRow, setHeaderRow] = useState(() => Math.max(0, rows.findIndex((r) => r.length >= 3)))
  const headers = rows[headerRow] ?? []
  const [m, setM] = useState<{ date: number; label: number; amount: number; debit: number; credit: number }>({ date: -1, label: -1, amount: -1, debit: -1, credit: -1 })
  const [invert, setInvert] = useState(false)
  const col = (key: keyof typeof m, label: string, optional = false) => (
    <label className="row">
      <span className="row-label">{label}</span>
      <select className="cat-select" value={m[key]} onChange={(e) => setM({ ...m, [key]: Number(e.target.value) })}>
        <option value={-1}>{optional ? '—' : 'Choisir…'}</option>
        {headers.map((h, i) => (
          <option key={i} value={i}>
            {h || `Colonne ${i + 1}`}
          </option>
        ))}
      </select>
    </label>
  )
  const ok = m.date >= 0 && m.label >= 0 && (m.amount >= 0 || m.debit >= 0 || m.credit >= 0)
  return (
    <>
      <p className="form-error">Colonnes non reconnues : indiquez-les ci-dessous.</p>
      <Group title="Ligne des titres de colonnes">
        <label className="row">
          <span className="row-label">Ligne</span>
          <select className="cat-select" value={headerRow} onChange={(e) => setHeaderRow(Number(e.target.value))}>
            {rows.slice(0, 15).map((r, i) => (
              <option key={i} value={i}>
                {i + 1} : {r.join(' | ').slice(0, 40)}
              </option>
            ))}
          </select>
        </label>
      </Group>
      <Group title="Colonnes" footer="Montant signé, ou bien débit et crédit séparés.">
        {col('date', 'Date')}
        {col('label', 'Libellé')}
        {col('amount', 'Montant', true)}
        {col('debit', 'Débit', true)}
        {col('credit', 'Crédit', true)}
        {m.amount >= 0 && (
          <label className="row">
            <span className="row-label">Les dépenses sont en positif</span>
            <input type="checkbox" role="switch" className="switch" checked={invert} onChange={(e) => setInvert(e.target.checked)} />
          </label>
        )}
      </Group>
      <button
        className="btn btn-primary btn-block"
        disabled={!ok}
        onClick={() =>
          onDone({
            headerRow,
            mapping: {
              date: m.date,
              label: m.label,
              ...(m.amount >= 0 ? { amount: m.amount, invert } : { debit: m.debit >= 0 ? m.debit : undefined, credit: m.credit >= 0 ? m.credit : undefined }),
            },
          })
        }
      >
        Lire le fichier
      </button>
    </>
  )
}
