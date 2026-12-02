// Faux client Supabase pour la demo : une session fictive, aucune table (le store bascule alors en mode demo avec les donnees d'exemple).
const resultat = (r: any): any => new Proxy(function () {}, {
  get: (_t, k) => (k === 'then' ? (ok: any) => Promise.resolve(r).then(ok) : () => resultat(r)),
  apply: () => resultat(r),
})
export const supabase: any = {
  auth: {
    getSession: async () => ({ data: { session: { access_token: 'demo', user: { id: 'demo-user', email: 'demo@pilobrain.tn' } } } }),
    getUser: async () => ({ data: { user: { id: 'demo-user', email: 'demo@pilobrain.tn' } } }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
    signOut: async () => ({}),
  },
  from: () => resultat({ data: null, error: { message: 'demo' }, count: 0 }),
  channel: () => ({ on() { return this }, subscribe() { return this } }),
  removeChannel: () => {},
}
