import { describe, expect, it } from 'vitest'
import { deriveSpace, newSpaceKey, pairingPayload, parsePairingPayload } from '../src/sync/space'
import { keyToPhrase, phraseToKey } from '../src/sync/phrase'

describe('espace de couple', () => {
  it('identifiant et jeton dérivés de la clé, sans la révéler', async () => {
    const key = newSpaceKey()
    const a = await deriveSpace(key, 'https://relais.exemple.workers.dev/')
    const b = await deriveSpace(key, 'https://relais.exemple.workers.dev')
    expect(a).toEqual(b)
    expect(a.spaceId).toMatch(/^[0-9a-f]{32}$/)
    expect(a.token).not.toContain(Buffer.from(key).toString('base64url'))
    const other = await deriveSpace(newSpaceKey(), 'https://relais.exemple.workers.dev')
    expect(other.spaceId).not.toBe(a.spaceId)
  })

  it('phrase de 24 mots : aller-retour, accents facultatifs, erreurs claires', () => {
    const key = newSpaceKey()
    const words = keyToPhrase(key)
    expect(words).toHaveLength(24)
    expect(phraseToKey(words.join(' '))).toEqual(key)
    const sansAccents = words.join('  ').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase()
    expect(phraseToKey(sansAccents)).toEqual(key)
    expect(() => phraseToKey(words.slice(0, 23).join(' '))).toThrow('24 mots')
    expect(() => phraseToKey([...words.slice(0, 23), 'zzzz'].join(' '))).toThrow('Mot inconnu')
    const swapped = [...words]
    ;[swapped[0], swapped[1]] = [swapped[1], swapped[0]]
    if (swapped[0] !== swapped[1]) expect(() => phraseToKey(swapped.join(' '))).toThrow()
  })

  it('QR code d’appairage', () => {
    const key = newSpaceKey()
    const p = pairingPayload('https://relais.exemple.workers.dev', key)
    expect(parsePairingPayload(p)).toEqual({ rawKey: key, relayUrl: 'https://relais.exemple.workers.dev' })
    expect(() => parsePairingPayload('https://autre.chose')).toThrow('pas un code')
    expect(() => pairingPayload('http://relais.exemple.com', key)).toThrow('https://')
  })
})
