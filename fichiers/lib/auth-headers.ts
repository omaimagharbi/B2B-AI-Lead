import { supabase } from '@/lib/supabase'

// En-tetes pour appeler une route /api reservee aux utilisateurs connectes (jeton de session Supabase).
export async function enteteJsonAuth(): Promise<Record<string, string>> {
  const { data } = await supabase.auth.getSession()
  const h: Record<string, string> = { 'Content-Type': 'application/json' }
  if (data.session?.access_token) h.Authorization = `Bearer ${data.session.access_token}`
  return h
}
