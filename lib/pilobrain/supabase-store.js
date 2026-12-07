// Stockage cle/valeur des modules pilobrain-pay et pilobrain-finance, sur Supabase (table pilo_kv, migration 93).
// Meme interface que memoryStore / upstashStore : get, set, setNX (verrou avec duree de vie), del.
import { supabaseAdmin } from '@/lib/supabase-admin'

const TABLE = 'pilo_kv'
const echec = (e) => new Error('Stockage Supabase : ' + (e?.message || e))
const vivant = (row) => !!row && (!row.exp || new Date(row.exp).getTime() > Date.now())

export function supabaseStore({ prefix = '', client = supabaseAdmin } = {}) {
  const key = (k) => prefix + k
  return {
    async get(k) {
      const { data, error } = await client.from(TABLE).select('v, exp').eq('k', key(k)).maybeSingle()
      if (error) throw echec(error)
      return vivant(data) ? data.v : null
    },
    async set(k, v) {
      const { error } = await client.from(TABLE).upsert({ k: key(k), v, exp: null, updated_at: new Date().toISOString() }, { onConflict: 'k' })
      if (error) throw echec(error)
    },
    // Ecrit seulement si la cle n'existe pas (ou si son verrou a expire). Atomique cote base : ON CONFLICT DO NOTHING.
    async setNX(k, v, ttlSec) {
      const kk = key(k)
      await client.from(TABLE).delete().eq('k', kk).lt('exp', new Date().toISOString())
      const exp = ttlSec ? new Date(Date.now() + ttlSec * 1000).toISOString() : null
      const { data, error } = await client.from(TABLE).upsert({ k: kk, v, exp }, { onConflict: 'k', ignoreDuplicates: true }).select('k')
      if (error) throw echec(error)
      return Array.isArray(data) && data.length > 0
    },
    async del(k) {
      const { error } = await client.from(TABLE).delete().eq('k', key(k))
      if (error) throw echec(error)
    },
  }
}
