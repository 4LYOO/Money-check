/**
 * Feuille modale en verre, qui monte du bas (niveau de profondeur le plus en avant).
 * Fermeture : bouton, toucher sur le fond, ou glisser la poignée vers le bas.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { ChevronLeft, X } from 'lucide-react'

interface Props {
  open: boolean
  /** Titre affiché (texte ou contrôle, ex. un sélecteur). */
  title: ReactNode
  /** Nom accessible de la feuille, si le titre n'est pas du texte. */
  label?: string
  onClose: () => void
  /** Si fourni, un bouton retour s'affiche (navigation dans la feuille). */
  onBack?: () => void
  children: ReactNode
}

export function Sheet({ open, title, label, onClose, onBack, children }: Props) {
  const [mounted, setMounted] = useState(open)
  const [shown, setShown] = useState(false)
  const sheetRef = useRef<HTMLDivElement>(null)
  const drag = useRef<{ id: number; y: number; dy: number; t: number } | null>(null)

  // Montage / démontage avec animation d'entrée et de sortie
  useEffect(() => {
    if (open) {
      setMounted(true)
      const r = requestAnimationFrame(() => requestAnimationFrame(() => setShown(true)))
      return () => cancelAnimationFrame(r)
    }
    setShown(false)
    const t = setTimeout(() => setMounted(false), 520)
    return () => clearTimeout(t)
  }, [open])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!mounted) return null

  const setOffset = (dy: number) => {
    const el = sheetRef.current
    if (!el) return
    el.style.transform = dy ? `translate3d(0,${dy}px,0)` : ''
  }

  return createPortal(
    <div className={`sheet-root${shown ? ' is-open' : ''}`}>
      <div className="sheet-backdrop" onClick={onClose} />
      <div className="sheet glass-float" ref={sheetRef} role="dialog" aria-modal="true" aria-label={label ?? (typeof title === 'string' ? title : undefined)}>
        <div
          className="sheet-grabber-zone"
          onPointerDown={(e) => {
            if ((e.target as Element).closest('button')) return
            e.currentTarget.setPointerCapture(e.pointerId)
            drag.current = { id: e.pointerId, y: e.clientY, dy: 0, t: e.timeStamp }
            sheetRef.current?.classList.add('is-dragging')
          }}
          onPointerMove={(e) => {
            const d = drag.current
            if (!d || d.id !== e.pointerId) return
            const raw = e.clientY - d.y
            // Vers le haut : forte résistance
            d.dy = raw > 0 ? raw : raw * 0.15
            setOffset(d.dy)
          }}
          onPointerUp={(e) => {
            const d = drag.current
            if (!d) return
            drag.current = null
            sheetRef.current?.classList.remove('is-dragging')
            const speed = d.dy / Math.max(1, e.timeStamp - d.t) // px/ms
            setOffset(0)
            if (d.dy > 140 || (d.dy > 40 && speed > 0.6)) onClose()
          }}
          onPointerCancel={() => {
            drag.current = null
            sheetRef.current?.classList.remove('is-dragging')
            setOffset(0)
          }}
        >
          <div className="sheet-grabber" />
          <div className="sheet-header">
            {onBack && (
              <button className="icon-button sheet-back" onClick={onBack} aria-label="Retour">
                <ChevronLeft size={22} strokeWidth={2} />
              </button>
            )}
            {typeof title === 'string' ? <h2>{title}</h2> : <div className="sheet-title-control">{title}</div>}
            <button className="icon-button" onClick={onClose} aria-label="Fermer">
              <X size={20} strokeWidth={2} />
            </button>
          </div>
        </div>
        <div className="sheet-body">{children}</div>
      </div>
    </div>,
    document.body,
  )
}
