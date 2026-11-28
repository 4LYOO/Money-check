import { describe, expect, it } from 'vitest'
import qrcode from 'qrcode-generator'
import jsQR from 'jsqr'
import { newSpaceKey, pairingPayload, parsePairingPayload } from '../src/sync/space'

/** Dessine le QR code comme l'appli (marge de 4 modules), puis le relit avec le décodeur de l'appli. */
function renderAndDecode(text: string, scale = 6) {
  const qr = qrcode(0, 'M')
  qr.addData(text)
  qr.make()
  const n = qr.getModuleCount() + 8
  const size = n * scale
  const data = new Uint8ClampedArray(size * size * 4).fill(255)
  for (let r = 0; r < n - 8; r++)
    for (let c = 0; c < n - 8; c++)
      if (qr.isDark(r, c))
        for (let y = 0; y < scale; y++)
          for (let x = 0; x < scale; x++) {
            const i = (((r + 4) * scale + y) * size + (c + 4) * scale + x) * 4
            data[i] = data[i + 1] = data[i + 2] = 0
          }
  return jsQR(data, size, size)?.data
}

describe('QR code d’appairage', () => {
  it('le code affiché se relit et redonne la même clé', () => {
    const key = newSpaceKey()
    const text = pairingPayload('https://money-check-relais.exemple.workers.dev', key)
    const decoded = renderAndDecode(text)
    expect(decoded).toBe(text)
    expect(parsePairingPayload(decoded!).rawKey).toEqual(key)
  })
})
