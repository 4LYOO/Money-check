/** Phrase de récupération : affichage numéroté, et saisie avec vérification mot à mot. */
import { isPhraseWord } from '../../sync/phrase'

export function PhraseGrid({ words }: { words: string[] }) {
  return (
    <ol className="phrase-grid">
      {words.map((w, i) => (
        <li key={i}>
          <span className="num">{i + 1}</span>
          {w}
        </li>
      ))}
    </ol>
  )
}

export function PhraseInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const words = value.trim().split(/[\s,.;]+/).filter(Boolean)
  const bad = words.filter((w) => !isPhraseWord(w))
  return (
    <div className="phrase-input">
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        rows={5}
        autoCapitalize="off"
        autoCorrect="off"
        autoComplete="off"
        spellCheck={false}
        placeholder="Les 24 mots, dans l'ordre, séparés par des espaces"
        aria-label="Phrase de récupération"
      />
      <p className={`group-footer${bad.length ? ' is-warning' : ''}`}>
        {words.length} / 24 mots{bad.length ? ` · mot inconnu : « ${bad[0]} »` : ''}
      </p>
    </div>
  )
}
