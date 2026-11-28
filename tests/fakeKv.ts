/** KV en mémoire pour tester le relais (listage trié comme Cloudflare KV). */
import type { KV } from '../worker/src/relay'

export class FakeKV implements KV {
  map = new Map<string, string>()
  async get(k: string) {
    return this.map.get(k) ?? null
  }
  async put(k: string, v: string) {
    this.map.set(k, v)
  }
  async delete(k: string) {
    this.map.delete(k)
  }
  async list({ prefix, cursor, limit = 1000 }: { prefix: string; cursor?: string; limit?: number }) {
    const all = [...this.map.keys()].filter((k) => k.startsWith(prefix)).sort()
    const start = cursor ? Number(cursor) : 0
    const keys = all.slice(start, start + limit).map((name) => ({ name }))
    const end = start + keys.length
    return { keys, list_complete: end >= all.length, cursor: end >= all.length ? undefined : String(end) }
  }
}
