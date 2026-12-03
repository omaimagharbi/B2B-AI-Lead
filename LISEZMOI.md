# Patch : PiloBrain V24 -> V25 (un lien par interface : Cabinet lot 19 / Real Estate lot 11)

1. Copie le contenu du dossier `fichiers/` par-dessus ton projet V24 (il remplace ou ajoute des fichiers, il n'en supprime aucun).
2. `npm install` (une petite bibliothèque de test est ajoutée).
3. Ajoute dans Vercel les variables `NEXT_PUBLIC_CABINET_URL`, `NEXT_PUBLIC_IMMO_URL` et `NEXT_PUBLIC_INVEST_URL` (voir `.env.local.example`), **avant** de redéployer.
4. Suis `LISEZMOI-VERCEL.md` pour brancher les deux liens dans Vercel et chez OVH. Aucune migration SQL dans ce lot.
