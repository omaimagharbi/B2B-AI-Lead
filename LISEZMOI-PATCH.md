# PATCH COMPLET B2B AI Lead -> V24 (cabinet lot 18)

A appliquer sur le dossier B2B-AI-Lead-version fourni (rien d'autre a faire avant).

1. Copier tout le contenu du dossier `fichiers/` a la racine du projet (ecraser les fichiers existants).
2. Supprimer du depot les fichiers listes dans `FICHIERS_SUPPRIMES.txt` (anciennes migrations combinees, remplacees par `00_MIGRATIONS_70_a_83_combinees.sql`).
3. `npm install`
4. SUPABASE : executer dans le SQL Editor `00_MIGRATIONS_70_a_83_combinees.sql`, puis `84` a `91` dans l'ordre (84_cabinet_os, 85, 86, 87, 88, 89, 90, 91_immobilier_os_lot10...).
5. Variables d'environnement : voir `.env.local.example` et `GUIDE-META.md` (inclus).
6. `npm run build`

Contenu : fichiers nouveaux + fichiers modifies (complets, pas des diffs).
