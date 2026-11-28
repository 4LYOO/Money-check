/**
 * Espace de couple : une clé aléatoire de 256 bits partagée par les deux téléphones.
 * - l'identifiant de l'espace et le jeton d'accès au relais sont DÉRIVÉS de la clé (SHA-256) ;
 * - le relais ne reçoit que l'identifiant et le jeton, jamais la clé ;
 * - la phrase de récupération (24 mots, liste française BIP-39) contient la clé.
 */
import { entropyToMnemonic, mnemonicToEntropy } from '@scure/bip39'
import { wordlist } from '@scure/bip39/wordlists/french.js'
import { fromBase64, randomBytes, toBase64 } from '../lib/crypto'

export interface SpaceInfo {
  spaceId: string
  token: string
  relayUrl: string
}

const enc = new TextEncoder()

async function sha256(parts: (Uint8Array | string)[]) {
  const chunks = parts.map((p) => (typeof p === 'string' ? enc.encode(p) : p))
  const all = new Uint8Array(chunks.reduce((n, c) => n + c.length, 0))
  let o = 0
  for (const c of chunks) {
    all.set(c, o)
    o += c.length
  }
  return new Uint8Array(await crypto.subtle.digest('SHA-256', all))
}

const hex = (b: Uint8Array) => [...b].map((x) => x.toString(16).padStart(2, '0')).join('')
export const b64url = (b: Uint8Array) => toBase64(b).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
export const fromB64url = (s: string) => fromBase64(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4))

export const newSpaceKey = () => randomBytes(32)

export async function deriveSpace(rawKey: Uint8Array, relayUrl: string): Promise<SpaceInfo> {
  if (rawKey.length !== 32) throw new Error('Clé invalide')
  const id = await sha256(['money-check/espace/v1', rawKey])
  const tok = await sha256(['money-check/jeton/v1', rawKey])
  return { spaceId: hex(id.slice(0, 16)), token: b64url(tok), relayUrl: normalizeRelayUrl(relayUrl) }
}

/** Clé AES-GCM NON extractible : une fois rangée, elle ne peut plus être relue, seulement utilisée. */
export function importSpaceKey(rawKey: Uint8Array<ArrayBuffer>) {
  return crypto.subtle.importKey('raw', rawKey, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt'])
}

export function normalizeRelayUrl(url: string) {
  const u = new URL(url.trim())
  if (u.protocol !== 'https:' && !(u.protocol === 'http:' && (u.hostname === 'localhost' || u.hostname === '127.0.0.1'))) {
    throw new Error("L'adresse du relais doit commencer par https://")
  }
  return u.origin + u.pathname.replace(/\/+$/, '')
}

/* ---------- phrase de récupération ---------- */

/** Retire accents et majuscules (la liste française reste sans ambiguïté sans accents). */
const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
const folded = new Map(wordlist.map((w) => [fold(w), w]))

export const keyToPhrase = (rawKey: Uint8Array) => entropyToMnemonic(rawKey, wordlist).split(' ')

/** Lit une phrase saisie (accents facultatifs). Lève une erreur claire si elle est invalide. */
export function phraseToKey(input: string): Uint8Array<ArrayBuffer> {
  const words = input.trim().split(/[\s,.;]+/).filter(Boolean)
  if (words.length !== 24) throw new Error(`La phrase doit contenir 24 mots (${words.length} saisis).`)
  const unknown = words.filter((w) => !folded.has(fold(w)))
  if (unknown.length) throw new Error(`Mot inconnu : « ${unknown[0]} ».`)
  try {
    return new Uint8Array(mnemonicToEntropy(words.map((w) => folded.get(fold(w))!).join(' '), wordlist))
  } catch {
    throw new Error('Phrase incorrecte : vérifiez l’ordre des mots.')
  }
}

export const isPhraseWord = (w: string) => folded.has(fold(w))

/* ---------- QR code d'appairage ---------- */

const QR_PREFIX = 'moneycheck:1:'

/** Contenu du QR code : adresse du relais + clé (l'identifiant de l'espace en est dérivé). */
export const pairingPayload = (relayUrl: string, rawKey: Uint8Array) => `${QR_PREFIX}${b64url(rawKey)}:${normalizeRelayUrl(relayUrl)}`

export function parsePairingPayload(text: string): { rawKey: Uint8Array<ArrayBuffer>; relayUrl: string } {
  if (!text.startsWith(QR_PREFIX)) throw new Error("Ce QR code n'est pas un code d'appairage Money Check.")
  const rest = text.slice(QR_PREFIX.length)
  const i = rest.indexOf(':')
  const rawKey = fromB64url(rest.slice(0, i))
  if (rawKey.length !== 32) throw new Error("Code d'appairage invalide.")
  return { rawKey, relayUrl: normalizeRelayUrl(rest.slice(i + 1)) }
}
