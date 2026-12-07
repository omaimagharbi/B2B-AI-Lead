// Identification des appelants des routes /api/pay et /api/finance. `headers` = objet simple (cles en minuscules).
import { createClient } from '@supabase/supabase-js'
import { supabaseAdmin } from '@/lib/supabase-admin'

async function utilisateur(headers) {
  const h = headers?.authorization || headers?.Authorization
  if (!h) return null
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)
  const { data, error } = await supabase.auth.getUser(String(h).replace(/^Bearer\s+/i, ''))
  return error || !data?.user ? null : data.user
}

// Client connecte : { userId, email, clientId, role } ou null
export async function clientConnecte(headers) {
  const u = await utilisateur(headers)
  if (!u) return null
  const { data: cu } = await supabaseAdmin.from('client_users').select('client_id, role').eq('auth_user_id', u.id).maybeSingle()
  return cu ? { userId: u.id, email: u.email, clientId: cu.client_id, role: cu.role } : null
}

// Administrateur de la plateforme (ADMIN_EMAILS) : { email } ou null
export async function adminConnecte(headers) {
  const u = await utilisateur(headers)
  if (!u?.email) return null
  const admins = (process.env.ADMIN_EMAILS ?? '').split(',').map((e) => e.trim()).filter(Boolean)
  return admins.includes(u.email) ? { email: u.email } : null
}
