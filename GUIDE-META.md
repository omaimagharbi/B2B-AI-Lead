# Guide : connecter Facebook, Instagram et Messenger (lot 14)

Ce que vous obtenez : les commentaires, les réactions et les messages reçus sur votre page Facebook (et sur le compte Instagram professionnel lié) arrivent automatiquement comme signaux dans **Ciblage**. La plateforme ne répond pas et ne publie rien.

Ce que ce guide NE garantit pas : le code suit la documentation de Meta, mais il n'a pas pu être testé contre Meta depuis l'environnement de développement. Faites un premier essai en **mode développement** (ci-dessous) avant tout le reste.

## 1. Créer l'application Meta (une seule fois, environ 30 minutes)

1. Allez sur developers.facebook.com, connectez-vous avec le compte qui **administre votre page Facebook**, puis « Créer une application », type « Entreprise » (Business).
2. Notez l'**identifiant de l'application** (META_APP_ID) et la **clé secrète** (Paramètres > Général > META_APP_SECRET).
3. Ajoutez les produits : **Facebook Login** (ou « Facebook Login for Business »), **Webhooks**, **Messenger**, et **Instagram** si vous voulez Instagram.
4. Dans Facebook Login > Paramètres : ajoutez cette adresse dans « URI de redirection OAuth valides » :
   `https://VOTRE-DOMAINE/api/cabinet/meta/callback`
5. Dans Webhooks :
   - objet **Page** : adresse de rappel `https://VOTRE-DOMAINE/api/webhook/meta`, « jeton de vérification » = la valeur que vous mettrez dans META_VERIFY_TOKEN ; abonnez les champs **feed** et **messages**.
   - objet **Instagram** (si utilisé) : même adresse et même jeton ; abonnez **comments** et **messages**.

## 2. Variables d'environnement (serveur)

| Variable | Valeur |
|---|---|
| `META_APP_ID` | identifiant de l'application |
| `META_APP_SECRET` | clé secrète de l'application (sert aussi à vérifier la signature des webhooks) |
| `META_VERIFY_TOKEN` | un texte secret de votre choix (le même que dans le tableau de bord Meta) |
| `NEXT_PUBLIC_SITE_URL` | l'adresse de votre site, sans `/` final (déjà utilisée pour Google Agenda) |
| `META_TOKEN_KEY` (facultatif) | clé pour chiffrer les jetons de page ; sinon dérivée de META_APP_SECRET |

Puis exécuter `89_cabinet_reseaux.sql` dans Supabase et redéployer.

## 3. Premier essai en mode développement (sans validation Meta)

Tant que l'application est en **mode développement**, elle fonctionne déjà pour les personnes qui ont un rôle sur l'application (administrateur, développeur, testeur). Donc, avec votre propre compte :

1. Dans la plateforme : Équipe & Paramètres > **Réseaux sociaux** > « Connecter Facebook / Instagram ».
2. Autorisez, puis choisissez la page à connecter.
3. Depuis un autre compte (lui aussi testeur), commentez une publication de la page ou écrivez-lui sur Messenger : un signal « Auto » doit apparaître dans Ciblage.

## 4. Passer en production (pour que vos clients et prospects réels soient pris en compte)

- Demander à Meta la **validation des autorisations** utilisées : `pages_show_list`, `pages_read_engagement`, `pages_manage_metadata`, `pages_messaging`, et pour Instagram `instagram_basic`, `instagram_manage_comments`, `instagram_manage_messages`. Meta demande une description, des captures vidéo de l'usage et une politique de confidentialité en ligne. **Prévoyez plusieurs jours, voire semaines.**
- Selon les cas, Meta demande aussi la **vérification de l'entreprise** (Business Verification).
- Passer l'application en mode **Live**.

## 5. Option B : import par un outil externe (Zapier, n8n, PhantomBuster, Apify…)

Équipe & Paramètres > Réseaux sociaux > « Activer et générer un jeton ». L'outil envoie ses signaux en POST à `https://VOTRE-DOMAINE/api/webhook/signaux` avec l'en-tête `Authorization: Bearer <jeton>`. Le format est affiché sur la page. Le jeton n'est montré qu'une fois ; en cas de perte, régénérez-le.

Limites : 50 signaux par appel, 300 signaux automatiques par jour et par cabinet, doublons ignorés sur 7 jours.

**Attention :** les outils qui lisent LinkedIn ou Facebook à votre place peuvent enfreindre leurs conditions d'utilisation et exposer votre compte à des restrictions. À utiliser en connaissance de cause. Pour Facebook et Instagram, préférez la connexion Meta.

## 6. Limites connues

- LinkedIn : aucune connexion officielle accessible à un petit cabinet (l'accès aux interactions des pages est réservé aux partenaires approuvés par LinkedIn). Pour LinkedIn : saisie manuelle, ou option B à vos risques.
- Les messages Messenger et Instagram ne sont reçus que comme signaux ; il n'y a pas de réponse depuis la plateforme (la boîte de réception unifiée reste en saisie manuelle pour ces canaux).
- La version de l'API Meta est fixée à v21.0 dans `lib/meta.ts` ; à mettre à jour quand Meta retire cette version.
- Les jetons de page sont chiffrés (AES-256-GCM) et stockés dans une table inaccessible depuis le navigateur ; ils ne sont jamais renvoyés à l'interface.
