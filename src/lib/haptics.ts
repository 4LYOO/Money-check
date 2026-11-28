/**
 * Petite vibration (retour haptique) comme dans les applis natives.
 * Safari sur iPhone (iOS 18 et plus) vibre légèrement quand on bascule un interrupteur
 * natif (<input type="checkbox" switch>) : on en bascule un, invisible, à la demande.
 * Sans effet ailleurs (ordinateur, Android, anciens iOS) ; respecte les réglages du téléphone.
 */
let label: HTMLLabelElement | null = null

export function haptic() {
  try {
    if (!label) {
      label = document.createElement('label')
      label.setAttribute('aria-hidden', 'true')
      label.style.cssText = 'position:fixed;width:1px;height:1px;opacity:0;pointer-events:none;overflow:hidden;left:-10px;top:-10px'
      const input = document.createElement('input')
      input.type = 'checkbox'
      input.setAttribute('switch', '')
      input.tabIndex = -1
      label.appendChild(input)
      document.body.appendChild(label)
    }
    label.click()
  } catch {
    /* sans importance */
  }
}
