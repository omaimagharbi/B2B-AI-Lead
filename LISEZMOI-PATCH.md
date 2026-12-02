# Patch PiloBrain : V21 -> V22 (Cabinet OS, lots 1 a 5)

Ce patch contient uniquement ce qui change par rapport a ton V21. Rien dans l'immobilier
(`app/immo`, `app/api/immo`, `lib/immo-os`) n'est touche.

## Methode A (la plus simple) : copier les fichiers
1. Sauvegarde ton projet V21 (ou fais un commit git).
2. Copie le contenu du dossier `fichiers/` PAR-DESSUS ton projet (memes chemins). Les 34 fichiers
   nouveaux sont ajoutes, les 8 fichiers modifies sont remplaces.
3. Si tu as modifie toi-meme l'un des 8 fichiers modifies depuis le V21, ne les ecrase pas :
   utilise la methode B ou lis leur diff dans `cabinet-V21-vers-V22.patch`.

## Methode B : appliquer le patch
Depuis la racine de ton projet V21 :

    patch -p1 --dry-run < cabinet-V21-vers-V22.patch   # verification, ne change rien
    patch -p1 < cabinet-V21-vers-V22.patch

(ou `git apply -p1 cabinet-V21-vers-V22.patch` sur un depot git propre). Teste : applique sur le V21 d'origine,
le patch redonne exactement la version V22.

## Ensuite (dans cet ordre)
1. Supabase > SQL Editor : `84_cabinet_os.sql`, puis `85_cabinet_os_lot2.sql`, puis `86_cabinet_inbox.sql`
   (additives, sans risque si relancees).
2. Redeployer. Ouvrir `/cabinet` (ou le bouton dore "PiloBrain Cabinet" en haut du dashboard classique).

## Fichiers modifies (a relire si tu as touche au code depuis V21)
- README.md
- app/api/outreach/send/route.ts
- app/api/strategie/generer/route.ts
- app/dashboard/page.tsx
- app/diagnostic/[token]/page.tsx
- lib/i18n.ts
- lib/pays.ts
- lib/professions.ts

## Fichiers nouveaux
- 84_cabinet_os.sql
- 85_cabinet_os_lot2.sql
- 86_cabinet_inbox.sql
- app/api/cabinet/repondre/route.ts
- app/cabinet/assistant/page.tsx
- app/cabinet/cab.css
- app/cabinet/calendrier/page.tsx
- app/cabinet/catalogue/page.tsx
- app/cabinet/ciblage/page.tsx
- app/cabinet/clients/page.tsx
- app/cabinet/diagnostic/page.tsx
- app/cabinet/equipe/page.tsx
- app/cabinet/fiche.tsx
- app/cabinet/flag.tsx
- app/cabinet/inbox/page.tsx
- app/cabinet/layout.tsx
- app/cabinet/marketing/page.tsx
- app/cabinet/multi-drop.tsx
- app/cabinet/page.tsx
- app/cabinet/pipeline/page.tsx
- app/cabinet/prospects/page.tsx
- app/cabinet/rapport-view.tsx
- app/cabinet/rapports/page.tsx
- app/cabinet/sessions/page.tsx
- app/cabinet/shell.tsx
- app/cabinet/soon.tsx
- app/cabinet/validation/page.tsx
- lib/cabinet-os/demo.ts
- lib/cabinet-os/flags.ts
- lib/cabinet-os/helpers.ts
- lib/cabinet-os/rapport.ts
- lib/cabinet-os/store.tsx
- lib/cabinet-os/types.ts
- lib/cabinet-os/ui.tsx

## Ce que changent les fichiers modifies (hors /cabinet)
- app/dashboard/page.tsx : bouton "PiloBrain Cabinet" dans l'en-tete.
- app/diagnostic/[token]/page.tsx, lib/i18n.ts : formulaire public avec "defi majeur" (4 choix + Autre) et "de quoi avez-vous besoin ?".
- app/api/outreach/send/route.ts : option `relance_diagnostic` (reservee a un utilisateur connecte du meme cabinet).
- app/api/strategie/generer/route.ts : historique des sessions ajoute au texte envoye a l'IA (sans effet si la table est absente).
- lib/pays.ts : 27 pays en plus (les 19 existants inchanges ; KW, BH, OM en zone Golfe). lib/professions.ts : postes en plus pour le cabinet de formation. Visibles aussi dans le dashboard classique.
- README.md : section Cabinet OS.
