/**
 * Classement automatique des lignes importées :
 *   libellé bancaire → clé normalisée → commerçant + catégorie + Besoin/Envie.
 * Ordre : règle apprise (corrections) → historique des dépenses → dictionnaire → « Autre ».
 */
import type { Expense, MerchantRule, NeedOrWant } from '../data/types'

export const fold = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toUpperCase()

/** Mots techniques des libellés bancaires, sans intérêt pour reconnaître le commerçant. */
const NOISE = [
  /\bPAIEMENT (PAR )?CARTE\b/g, /\bPAIEMENT CB\b/g, /\bACHAT CB\b/g, /\bFACTURE CARTE\b/g, /\bCARTE\b/g, /\bCB\b/g,
  /\bPRLV( SEPA)?\b/g, /\bPRELEVEMENT( SEPA)?\b/g, /\bVIR(EMENT)?( SEPA)?( INST(ANTANE)?)?( RECU| EMIS)?\b/g,
  /\bECHEANCE PRET\b/g, /\bRETRAIT DAB\b/g, /\bDU \d{6}\b/g, /\bDE\b/g, /\bDU\b/g,
  /\b\d{1,2}[/.]\d{1,2}([/.]\d{2,4})?\b/g, // dates
  /\b[X*]+\d{2,4}\b/g, /\b\d{4}X+\d*\b/g, // numéros de carte masqués
  /\bREF\S*/g, /\bMOTIF\b.*$/g, /\/.*$/g, // références, motifs
  /\b\d{3,}\b/g, // longs numéros
  /\bFR\d*\b/g, /\bSAS\b|\bSARL\b|\bSA\b|\bSCI\b/g,
]

/** Clé normalisée d'un libellé (2 à 3 mots significatifs). Ex. « CB CARREFOUR CITY 26/11 » → « CARREFOUR CITY ». */
export function labelKey(label: string): string {
  let s = ` ${fold(label)} `.replace(/[^A-Z0-9/.* ]+/g, ' ')
  for (const re of NOISE) s = s.replace(re, ' ')
  const words = s.split(/\s+/).filter((w) => w.length > 1 && !/^\d+$/.test(w))
  return words.slice(0, 3).join(' ') || fold(label).trim().slice(0, 30)
}

const ACRONYMS = new Set(['sncf', 'edf', 'sfr', 'ratp', 'cic', 'bnp', 'lcl', 'ikea', 'fnac', 'ugc', 'kfc', 'sci', 'caf', 'cpam', 'urssaf', 'h&m', 'bp'])

/** Nom de commerçant lisible à partir de la clé : « CARREFOUR CITY » → « Carrefour City ». */
export function merchantName(key: string): string {
  return key
    .toLowerCase()
    .split(' ')
    .map((w) => (ACRONYMS.has(w) ? w.toUpperCase() : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(' ')
}

/** Dictionnaire de départ (commerçants courants en France). */
const DICTIONARY: [RegExp, string, string | null, NeedOrWant][] = [
  [/CARREFOUR|LECLERC|AUCHAN|INTERMARCHE|LIDL|ALDI|MONOPRIX|FRANPRIX|CASINO|SUPER U|HYPER U|SYSTEME U|\bU EXPRESS|PICARD|NATURALIA|BIOCOOP|GRAND FRAIS|CORA|MATCH|SPAR|NETTO|LEADER PRICE|DRIVE/, 'cat-courses', null, 'besoin'],
  [/UBER ?EATS|DELIVEROO|JUST ?EAT|MCDO|MC DONALD|BURGER KING|KFC|STARBUCKS|PAUL\b|BRIOCHE DOREE|RESTAURANT|RESTO|BRASSERIE|PIZZ|SUSHI|BOULANGERIE|CAFE|BAR\b|PRET A MANGER/, 'cat-restos', null, 'envie'],
  [/SNCF|OUIGO|TRAINLINE|RATP|NAVIGO|TRANSILIEN|BLABLACAR/, 'cat-transport', 'cat-transport-abonnement', 'besoin'],
  [/UBER\b|BOLT|TOTAL|ESSO|SHELL|\bBP\b|AVIA|PEAGE|VINCI|SANEF|APRR|PARKING|INDIGO|LIME|DOTT/, 'cat-transport', 'cat-transport-ponctuel', 'besoin'],
  [/NETFLIX|SPOTIFY|DEEZER|DISNEY|CANAL|PRIME VIDEO|APPLE\.COM|ICLOUD|GOOGLE ?(STORAGE|ONE|PLAY)|YOUTUBE|MOLOTOV|PLAYSTATION|XBOX|NINTENDO/, 'cat-abonnements', null, 'envie'],
  [/FREE|ORANGE|SFR|BOUYGUES|SOSH|RED BY|B AND YOU/, 'cat-logement', 'cat-logement-internet', 'besoin'],
  [/EDF|ENGIE|TOTALENERGIES|EAU|VEOLIA|SUEZ|SAUR/, 'cat-logement', 'cat-logement-energie', 'besoin'],
  [/LOYER|FONCIA|NEXITY|CITYA|SCI\b|AGENCE IMMO/, 'cat-logement', 'cat-logement-loyer', 'besoin'],
  [/PHARMACIE|PHIE|DOCTOLIB|MEDECIN|DOCTEUR|DR\b|DENTISTE|OPTIC|LABORATOIRE|HOPITAL|CLINIQUE|MUTUELLE/, 'cat-sante', null, 'besoin'],
  [/ZARA|H ?& ?M|\bHM\b|UNIQLO|KIABI|DECATHLON|CELIO|JULES|PRIMARK|ZALANDO|VINTED|SHEIN|GALERIES LAFAYETTE|PRINTEMPS/, 'cat-vetements', null, 'envie'],
  [/IKEA|LEROY MERLIN|CASTORAMA|BRICO|BOULANGER|DARTY|MAISONS DU MONDE|CONFORAMA|BUT\b|ACTION\b|GIFI/, 'cat-maison', null, 'besoin'],
  [/FNAC|CULTURA|CINEMA|UGC|PATHE|GAUMONT|MK2|STEAM|BASIC FIT|FITNESS|SALLE DE SPORT|THEATRE|MUSEE|CONCERT|TICKETMASTER/, 'cat-loisirs', null, 'envie'],
]

/** Besoin ou Envie par défaut selon la catégorie. */
const KIND_BY_CATEGORY: Record<string, NeedOrWant> = {
  'cat-restos': 'envie',
  'cat-loisirs': 'envie',
  'cat-vetements': 'envie',
  'cat-cadeaux': 'envie',
  'cat-abonnements': 'envie',
}
export const defaultKind = (categoryId: string): NeedOrWant => KIND_BY_CATEGORY[categoryId] ?? 'besoin'

export interface Suggestion {
  key: string
  merchant: string
  categoryId: string
  subcategoryId: string | null
  kind: NeedOrWant
  source: 'appris' | 'historique' | 'dictionnaire' | 'defaut'
}

/** Index de l'historique : commerçant (sans accents ni majuscules) → dernière catégorie utilisée. */
export function historyIndex(expenses: Expense[]) {
  const map = new Map<string, { categoryId: string; subcategoryId: string | null; kind: NeedOrWant; date: string; merchant: string }>()
  for (const e of expenses) {
    if (e.deletedAt !== null || !e.merchant) continue
    const k = labelKey(e.merchant)
    const cur = map.get(k)
    if (!cur || e.date >= cur.date) map.set(k, { categoryId: e.categoryId, subcategoryId: e.subcategoryId, kind: e.kind, date: e.date, merchant: e.merchant })
  }
  return map
}

export function classify(
  label: string,
  ctx: { rules: Map<string, MerchantRule>; history: ReturnType<typeof historyIndex>; validCategories: Set<string> },
): Suggestion {
  const key = labelKey(label)
  const ok = (id: string) => ctx.validCategories.has(id)
  const rule = ctx.rules.get(key)
  if (rule && rule.deletedAt === null && ok(rule.categoryId)) {
    return { key, merchant: rule.merchant, categoryId: rule.categoryId, subcategoryId: rule.subcategoryId, kind: rule.kind, source: 'appris' }
  }
  const h = ctx.history.get(key)
  if (h && ok(h.categoryId)) return { key, merchant: h.merchant, categoryId: h.categoryId, subcategoryId: h.subcategoryId, kind: h.kind, source: 'historique' }
  const f = fold(label)
  for (const [re, cat, sub, kind] of DICTIONARY) {
    if (re.test(f) && ok(cat)) return { key, merchant: merchantName(key), categoryId: cat, subcategoryId: sub && ok(sub) ? sub : null, kind, source: 'dictionnaire' }
  }
  const fallback = ok('cat-autre') ? 'cat-autre' : [...ctx.validCategories][0]
  return { key, merchant: merchantName(key), categoryId: fallback, subcategoryId: null, kind: defaultKind(fallback), source: 'defaut' }
}
