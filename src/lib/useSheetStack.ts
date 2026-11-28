/** Pile de pages à l'intérieur d'une feuille modale (aller, retour, revenir à la racine). */
import { useCallback, useState } from 'react'

export function useSheetStack<R>(root: R) {
  const [stack, setStack] = useState<R[]>([root])
  const [wentBack, setWentBack] = useState(false)
  const push = useCallback((r: R) => {
    setWentBack(false)
    setStack((s) => [...s, r])
  }, [])
  const back = useCallback(() => {
    setWentBack(true)
    setStack((s) => (s.length > 1 ? s.slice(0, -1) : s))
  }, [])
  /** Repart d'une pile donnée (ex. ouvrir directement une page). */
  const reset = useCallback((s: R[]) => {
    setWentBack(false)
    setStack(s)
  }, [])
  return { route: stack[stack.length - 1], depth: stack.length, push, back, reset, wentBack }
}
