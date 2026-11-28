import { beforeEach, describe, expect, it, vi } from 'vitest'
import { handle, COMPACTION_MARGIN_MS } from '../worker/src/relay'
import { FakeKV } from './fakeKv'

const SPACE = 'a'.repeat(32)
const TOKEN = 'jeton-de-test-0123456789abcdef'
let kv: FakeKV
const env = () => ({ RELAY: kv, ALLOWED_ORIGIN: 'https://app.test' })
const req = (method: string, path: string, body?: unknown, token = TOKEN) =>
  handle(
    new Request(`https://relais.test/v1/spaces/${SPACE}/${path}`, {
      method,
      headers: { Origin: 'https://app.test', Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    }),
    env(),
  )

beforeEach(() => {
  kv = new FakeKV()
})

describe('relais', () => {
  it('enregistre le jeton à la première écriture (empreinte seulement) et refuse un autre jeton', async () => {
    expect((await req('POST', 'events', { iv: 'aa', data: 'bb', device: 'd1' })).status).toBe(201)
    expect(kv.map.get(`${SPACE}:auth`)).toMatch(/^[0-9a-f]{64}$/)
    expect([...kv.map.values()].join()).not.toContain(TOKEN)
    expect((await req('GET', 'events', undefined, 'autre-jeton-0123456789abcdef')).status).toBe(403)
    expect((await req('POST', 'events', { iv: 'aa', data: 'bb' }, 'autre-jeton-0123456789abcdef')).status).toBe(403)
  })

  it('une lecture ne crée pas l’espace', async () => {
    const r = await req('GET', 'events?since=0')
    expect(await r.json()).toEqual({ events: [], next: null, snapshot: null })
    expect(kv.map.size).toBe(0)
  })

  it('renvoie les blocs depuis une date, dans l’ordre', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(1_000_000_000)
    await req('POST', 'events', { iv: 'i1', data: 'd1' })
    vi.setSystemTime(1_000_001_000)
    await req('POST', 'events', { iv: 'i2', data: 'd2' })
    vi.useRealTimers()
    const all = await (await req('GET', 'events?since=0')).json()
    expect(all.events.map((e: { data: string }) => e.data)).toEqual(['d1', 'd2'])
    const after = await (await req('GET', 'events?since=1000000500')).json()
    expect(after.events.map((e: { data: string }) => e.data)).toEqual(['d2'])
  })

  it('compacte : instantané + effacement des vieux blocs, rendu à qui est en retard', async () => {
    vi.useFakeTimers()
    const t0 = 2_000_000_000
    vi.setSystemTime(t0)
    await req('POST', 'events', { iv: 'i', data: 'vieux' })
    vi.setSystemTime(t0 + COMPACTION_MARGIN_MS * 3)
    await req('POST', 'events', { iv: 'i', data: 'recent' })
    const now = t0 + COMPACTION_MARGIN_MS * 3 + 1000
    vi.setSystemTime(now)
    const r = await (await req('PUT', 'snapshot', { iv: 'si', data: 'etat', upTo: now })).json()
    vi.useRealTimers()
    expect(r.deleted).toBe(1)
    const late = await (await req('GET', 'events?since=0')).json()
    expect(late.snapshot.data).toBe('etat')
    expect(late.events.map((e: { data: string }) => e.data)).toEqual(['recent'])
    const fresh = await (await req('GET', `events?since=${now}`)).json()
    expect(fresh.snapshot).toBeNull()
  })

  it('refuse les espaces invalides, les origines inconnues et les blocs mal formés', async () => {
    const bad = await handle(new Request('https://relais.test/v1/spaces/zzz/events', { headers: { Authorization: `Bearer ${TOKEN}` } }), env())
    expect(bad.status).toBe(400)
    const origin = await handle(
      new Request(`https://relais.test/v1/spaces/${SPACE}/events`, { headers: { Origin: 'https://pirate.test', Authorization: `Bearer ${TOKEN}` } }),
      env(),
    )
    expect(origin.status).toBe(403)
    expect((await req('POST', 'events', { data: 'x' })).status).toBe(400)
    expect((await req('POST', 'events', { iv: 'a', data: 'b' }, '')).status).toBe(401)
  })
})
