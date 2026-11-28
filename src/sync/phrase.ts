/**
 * Phrase de récupération : 24 mots de la liste française BIP-39 (contient la clé du couple).
 * Module séparé : la liste de mots n'est chargée qu'à l'ouverture de la synchro.
 */
import { entropyToMnemonic, mnemonicToEntropy } from '@scure/bip39'
import { wordlist } from '@scure/bip39/wordlists/french.js'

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

