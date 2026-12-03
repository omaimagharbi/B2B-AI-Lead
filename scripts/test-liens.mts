import { spaceForHost, routeDecision, normHost, type SpaceEnv } from '../lib/space'
let pass = 0, fail = 0
const ok = (c: unknown, m: string) => { if (c) { pass++; console.log('  OK  ', m) } else { fail++; console.log('  FAIL', m) } }
const URLS: SpaceEnv = { cabinetUrl: 'https://cabinet.pilobrain.com', immoUrl: 'https://immo.pilobrain.com' }
const none: SpaceEnv = {}

// ---------- Reconnaissance du lien ----------
ok(spaceForHost('cabinet.pilobrain.com', URLS) === 'cabinet' && spaceForHost('immo.pilobrain.com', URLS) === 'immo', 'adresses configurees : cabinet. -> Cabinet, immo. -> Real Estate')
ok(spaceForHost('IMMO.PiloBrain.com:443', URLS) === 'immo' && normHost('Immo.Pilobrain.com.') === 'immo.pilobrain.com', 'majuscules, port et point final ignores')
ok(spaceForHost('pilobrain.com', URLS) === null && spaceForHost('www.pilobrain.com', URLS) === null && spaceForHost('invest.pilobrain.com', URLS) === null, 'domaine racine, www et invest. : jamais un espace (le site principal reste comme avant)')
ok(spaceForHost('pilobrain-git-main-xyz.vercel.app', URLS) === null && spaceForHost('immo-abc.vercel.app', none) === null && spaceForHost('localhost:3000', none) === null, 'adresses de test Vercel et localhost : jamais un espace')
ok(spaceForHost('formation.pilobrain.com', none) === 'cabinet' && spaceForHost('training.exemple.org', none) === 'cabinet' && spaceForHost('realestate.pilobrain.com', none) === 'immo' && spaceForHost('immobilier.pilobrain.com', none) === 'immo', 'sans configuration : reconnaissance par le premier mot du domaine')
ok(spaceForHost('immo.localhost:3000', none) === 'immo' && spaceForHost('cabinet.localhost', none) === 'cabinet', 'essai en local : immo.localhost et cabinet.localhost')
ok(spaceForHost('mon-cabinet.pilobrain.com', none) === null && spaceForHost('cabinetx.pilobrain.com', none) === null, 'un premier mot different n est pas reconnu (comparaison exacte)')
ok(spaceForHost('espace.client.fr', { cabinetUrl: 'https://espace.client.fr' }) === 'cabinet', 'un domaine personnalise configure est reconnu')
ok(spaceForHost('', URLS) === null && spaceForHost(null, URLS) === null && spaceForHost('x', URLS) === null, 'adresse vide ou invalide : rien')
ok(spaceForHost('a.b.c', { cabinetUrl: 'pas une adresse' }) === null, 'adresse mal configuree : ignoree sans plantage')

// ---------- Que faire de la requete ----------
const d = (host: string, pathname: string, env: SpaceEnv = URLS, search = '') => routeDecision({ host, pathname, search }, env)
ok(JSON.stringify(d('immo.pilobrain.com', '/')) === JSON.stringify({ type: 'rewrite', pathname: '/immo' }), 'immo.pilobrain.com/ affiche l interface Real Estate')
ok(JSON.stringify(d('cabinet.pilobrain.com', '/')) === JSON.stringify({ type: 'rewrite', pathname: '/cabinet' }), 'cabinet.pilobrain.com/ affiche l interface Cabinet')
ok(d('pilobrain.com', '/').type === 'next' && d('www.pilobrain.com', '/').type === 'next', 'le site principal garde sa page d accueil')
for (const p of ['/auth', '/dashboard', '/admin', '/immo/leads', '/diagnostic', '/desinscription/abc', '/cgu']) ok(d('immo.pilobrain.com', p).type === 'next', `immo. : ${p} passe sans changement`)
for (const p of ['/auth', '/dashboard', '/cabinet/prospects', '/rapport/xyz']) ok(d('cabinet.pilobrain.com', p).type === 'next', `cabinet. : ${p} passe sans changement`)
let r = d('immo.pilobrain.com', '/cabinet/prospects', URLS, '?id=5')
ok(r.type === 'redirect' && r.url === 'https://cabinet.pilobrain.com/cabinet/prospects?id=5', 'une page Cabinet ouverte sur immo. est renvoyee vers cabinet.pilobrain.com (avec ses parametres)')
r = d('cabinet.pilobrain.com', '/immo')
ok(r.type === 'redirect' && r.url === 'https://immo.pilobrain.com/immo', 'une page Real Estate ouverte sur cabinet. est renvoyee vers immo.pilobrain.com')
ok(d('immo.pilobrain.com', '/cabinet', none).type === 'next' && d('immo.pilobrain.com', '/cabinet', { immoUrl: 'https://immo.pilobrain.com' }).type === 'next', 'adresse de l autre espace non configuree : pas de renvoi (jamais une impasse)')
ok(d('immo.pilobrain.com', '/cabinet', { cabinetUrl: 'https://immo.pilobrain.com', immoUrl: 'https://immo.pilobrain.com' }).type === 'next', 'mauvaise configuration (meme adresse) : pas de boucle de redirection')
ok(d('immo.pilobrain.com', '/cabinetx').type === 'next' && d('immo.pilobrain.com', '/immobilier').type === 'next', 'un chemin qui ressemble a /cabinet n est pas confondu')
ok(d('pilobrain.com', '/cabinet').type === 'next' && d('pilobrain.com', '/immo').type === 'next', 'sur le site principal, /cabinet et /immo restent accessibles comme avant')
ok(d('vercel-preview.vercel.app', '/').type === 'next' && d('localhost:3000', '/immo').type === 'next', 'adresses de test : comportement inchange')
console.log(`\n${pass} OK, ${fail} ECHEC`); process.exit(fail ? 1 : 0)
