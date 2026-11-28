/**
 * Pavé numérique personnalisé, grand, affiché dès l'ouverture.
 * Appui long sur « effacer » : tout effacer. Le clavier physique fonctionne aussi.
 */
import { useEffect, useRef } from 'react'
import { Delete } from 'lucide-react'
import type { Key } from '../../lib/keypad'

const KEYS: Key[] = ['1', '2', '3', '4', '5', '6', '7', '8', '9', ',', '0', 'del']

export function Keypad({ onKey }: { onKey: (k: Key) => void }) {
  const longPress = useRef<number | undefined>(undefined)
  const fired = useRef(false)

  // Clavier physique (ordinateur, clavier Bluetooth), sauf si un champ texte a le focus
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (t.closest('input, textarea, select')) return
      if (/^[0-9]$/.test(e.key)) onKey(e.key as Key)
      else if (e.key === ',' || e.key === '.') onKey(',')
      else if (e.key === 'Backspace') onKey('del')
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onKey])

  return (
    <div className="keypad" role="group" aria-label="Pavé numérique">
      {KEYS.map((k) =>
        k === 'del' ? (
          <button
            key={k}
            className="key key-del"
            aria-label="Effacer (appui long : tout effacer)"
            onPointerDown={() => {
              fired.current = false
              longPress.current = window.setTimeout(() => {
                fired.current = true
                onKey('clear')
              }, 450)
            }}
            onPointerUp={() => clearTimeout(longPress.current)}
            onPointerLeave={() => clearTimeout(longPress.current)}
            onClick={() => !fired.current && onKey('del')}
          >
            <Delete size={24} strokeWidth={1.7} />
          </button>
        ) : (
          <button key={k} className="key num" onClick={() => onKey(k)}>
            {k}
          </button>
        ),
      )}
    </div>
  )
}
