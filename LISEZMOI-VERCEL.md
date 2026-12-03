# Mettre en ligne Cabinet et Real Estate avec 2 liens (un seul projet Vercel)

Tu obtiens :
- `https://cabinet.pilobrain.com` : l'interface **Cabinet** ;
- `https://immo.pilobrain.com` : l'interface **Real Estate** ;
- (inchange) `https://pilobrain.com` : le site habituel.

Les noms `cabinet` et `immo` sont des exemples : tu peux en choisir d'autres (voir « Changer les noms » en bas).
Invest OS reste un **autre** projet Vercel, avec son propre lien (`invest.pilobrain.com`) : voir son README.

## Etape 1 : le code sur GitHub
1. Cree un depot GitHub **prive** (ou utilise celui que tu as deja) et envoie-y le contenu de ce projet : `app/`, `lib/`, `public/`, `middleware.ts`, `package.json`... **a la racine** du depot.
2. Invite sur ce depot le developpeur de ton partenaire (Settings > Collaborators). Il n'a acces ni a Invest ni a tes cles.

## Etape 2 : le projet Vercel
1. Vercel > **Add New > Project** > choisis le depot > ne change rien aux reglages de build.
2. **Avant de cliquer sur Deploy**, ouvre **Environment Variables** et ajoute toutes les variables de `.env.local.example`, dont les trois nouvelles :
   - `NEXT_PUBLIC_CABINET_URL` = `https://cabinet.pilobrain.com`
   - `NEXT_PUBLIC_IMMO_URL` = `https://immo.pilobrain.com`
   - `NEXT_PUBLIC_INVEST_URL` = `https://invest.pilobrain.com`
   - `NEXT_PUBLIC_SITE_URL` = `https://pilobrain.com` (ou l'adresse de ton site principal)
3. Clique **Deploy**.
> Ces variables `NEXT_PUBLIC_...` sont integrees au site **a la compilation**. Si tu les ajoutes ou les changes plus tard, il faut **redeployer** (Deployments > ... > Redeploy).

## Etape 3 : brancher les deux liens dans Vercel
1. Projet Vercel > **Settings > Domains** > **Add**.
2. Ajoute `cabinet.pilobrain.com`, puis `immo.pilobrain.com` (et `pilobrain.com` / `www.pilobrain.com` si le site principal est aussi sur ce projet).
3. Pour chacun, Vercel affiche l'enregistrement DNS a creer (un **CNAME**). Garde cette page ouverte.

## Etape 4 : creer les deux liens chez OVH
1. OVH > **Noms de domaine** > `pilobrain.com` > onglet **Zone DNS** > **Ajouter une entree** > **CNAME**.
2. Cree deux entrees :
   - sous-domaine `cabinet` -> cible = la valeur indiquee par Vercel (souvent `cname.vercel-dns.com.`) ;
   - sous-domaine `immo` -> la meme cible.
3. Attends quelques minutes (parfois plus). Dans Vercel > Domains, chaque lien passe a **Valid Configuration** et le cadenas HTTPS est cree tout seul.

## Etape 5 : Supabase (autoriser les deux liens)
Supabase > **Authentication > URL Configuration** :
- **Site URL** = `https://pilobrain.com` ;
- **Redirect URLs** : ajoute `https://cabinet.pilobrain.com/**` et `https://immo.pilobrain.com/**`.
(Sans cela, les liens « mot de passe oublie » et de confirmation peuvent refuser le nouveau lien.)

## Etape 6 : mettre a jour les adresses chez les services externes
- **Meta (Cabinet)** : adresse de retour `https://cabinet.pilobrain.com/api/cabinet/meta/callback`.
- **Google Agenda (Cabinet)** : adresse de retour `https://cabinet.pilobrain.com/api/calendrier/google/callback`.
- **Real Estate** (paiement MyFatoorah, WhatsApp) : utilise les adresses affichees dans les Reglages de l'interface Real Estate ; elles partent maintenant de `https://immo.pilobrain.com`.
- Les webhooks deja configures sur l'ancienne adresse continuent de marcher tant que l'ancien domaine existe : change-les quand tu veux, un par un.

## Etape 7 : verifier (5 minutes)
1. Ouvre `https://cabinet.pilobrain.com` : tu dois arriver dans l'interface **Cabinet** (ou sa connexion).
2. Ouvre `https://immo.pilobrain.com` : tu dois arriver dans l'interface **Real Estate**.
3. Connecte-toi sur chacun : tu arrives dans la bonne interface. **Tu te connectes une fois par lien** (c'est normal : un navigateur garde une session par adresse).
4. Sur le lien immo, ouvre `https://immo.pilobrain.com/cabinet` : tu es renvoye vers le lien Cabinet.
5. Ouvre `https://pilobrain.com` : le site habituel.

## Si ca ne marche pas
| Symptome | Cause probable | Solution |
|---|---|---|
| Le lien affiche le site habituel au lieu de l'interface | `NEXT_PUBLIC_CABINET_URL` / `NEXT_PUBLIC_IMMO_URL` absentes ou fausses au moment du deploiement | Verifie-les dans Vercel, puis **Redeploy** |
| Vercel affiche « Invalid Configuration » sur un lien | Le CNAME n'est pas encore (ou mal) cree chez OVH | Reprends l'etape 4 avec la valeur exacte donnee par Vercel, attends, clique « Refresh » |
| « Site non securise » | Le certificat HTTPS n'est pas encore cree | Attends la validation du domaine dans Vercel (quelques minutes) |
| Le mot de passe oublie ne marche pas sur un lien | Redirect URLs de Supabase | Etape 5 |
| Tu dois te reconnecter en changeant de lien | Normal : une session par adresse | Rien a faire |
| Erreur « plus de 12 fonctions » au deploiement | Limite du plan Vercel Hobby | Voir la section « Limite Vercel Hobby » du README. Le fichier `middleware.ts` n'ajoute pas de fonction serveur ; verifie le compteur dans ton tableau de bord Vercel au premier deploiement |

## Changer les noms des liens
Choisis les noms que tu veux (par exemple `formation.pilobrain.com` et `agence.pilobrain.com`) : ajoute-les dans Vercel (etape 3) et chez OVH (etape 4), puis mets les memes adresses dans `NEXT_PUBLIC_CABINET_URL` et `NEXT_PUBLIC_IMMO_URL` et **redeploie**. Le site reconnait le lien d'apres ces deux variables.

## Test en local (facultatif, pour le developpeur)
`npm install`, `npm run dev`, puis ouvre `http://cabinet.localhost:3000` et `http://immo.localhost:3000` (les navigateurs modernes savent resoudre `*.localhost`).
