# Patch lots 6 a 15 - a appliquer sur le lot 5

Contient uniquement ce qui change entre `PiloBrain-V22-cabinet-lot5-complet` et le lot 15. Cumulatif : il remplace tous les patchs precedents.
Lots : 6 Clients & apprenants, 7 Assistant IA, 8 Rapports, 9 Securisation des envois, 10 Equipe & Parametres, 11 Rejet d'un diagnostic et demande d'informations, 12 Arabe, 13 Signaux sociaux, 14 Connexion Meta + option B + menu fixe, 15 Alignement sur la maquette.

## Methode A (copie)
Sauvegarde ton projet, puis copie le contenu du dossier `fichiers/` par-dessus (36 fichiers nouveaux, 33 modifies).

## Methode B (patch)
Depuis la racine du projet : `patch -p1 < cabinet-lot5-vers-lot15.patch`
A preferer si tu as modifie toi-meme l'un des fichiers existants (voir README.md du projet).

## Ensuite
1. Dans Supabase, executer dans l'ordre : `84_cabinet_os.sql`, `85_cabinet_os_lot2.sql`, `86_cabinet_inbox.sql` (si ce n'est pas fait), puis **`87_cabinet_apprenants.sql`, `88_cabinet_signaux.sql`, `89_cabinet_reseaux.sql`, `90_cabinet_vitrine.sql`**. Tous sont sans risque si relances.
2. Variables : `GEMINI_API_KEY` ou `ANTHROPIC_API_KEY` (assistant, analyse des signaux, reponse IA), `GOOGLE_CALENDAR_CLIENT_ID` (agenda), `NEXT_PUBLIC_SITE_URL`, et pour Facebook / Instagram / Messenger `META_APP_ID`, `META_APP_SECRET`, `META_VERIFY_TOKEN` (voir `GUIDE-META.md`).
3. Redeployer. Deployer ensemble les routes securisees ET les pages qui envoient le jeton (dashboard + cabinet).
4. Faire un essai complet avec un prospect de test (envoi, validation, import CSV, invitation, Google Agenda, signal avec analyse IA, reponse IA).

## Lot 15 (resume)
Tableau de bord (6 indicateurs avec evolution, 4 cartes, assistant), Ciblage (carte de detection des signaux appliquee pour de vrai), Prospects (import CSV, colonnes de la maquette), Diagnostic (service vise), Catalogue (taux d'occupation, unites de prix, Modifier, Autre), Clients & apprenants (evolutions), Boite de reception (Reponse IA), Assistant IA (panneau 12 rubriques / 24 questions), Equipe (invitation + connexions), en-tete lisible, menu fixe. Migration : `90_cabinet_vitrine.sql`.

L'immobilier (`app/immo`, `app/api/immo`, `lib/immo-os`) n'est pas touche.
