# One Coach (iOS et Android)

Application de réservation de coaching privé. Un compte, deux espaces : famille et coach. Lancement à Paris.

- `src/` : l'application (écrans, styles, accès aux données). Elle utilise les mêmes tables et fonctions Supabase que www.onesport.fr/academy/.
- `npm install --legacy-peer-deps`, puis `npm run build` : génère `www/` et `../../coach-app/` (version testable sur www.onesport.fr/coach-app/, démonstration avec `?demo=1`).
- `npm run ios` / `npm run android` : met à jour puis ouvre le projet dans Xcode / Android Studio. Node 24 minimum.
- `python3 icons.py symbole.png` : régénère les icônes.
- GitHub Actions (`One Coach`) : compile les deux versions à chaque modification et fournit un APK de test.

Identifiant : `fr.onesport.coach`. Les clés de signature ne vont jamais dans ce dépôt, qui est public.

## Avant la publication
1. Fonction serveur de suppression de compte (Apple 5.1.1(v), Google Play). Aujourd'hui la demande part par e-mail.
2. Notifications poussées (clés Apple et Firebase).
3. Paiement réel testé sur téléphone, compte de démonstration pour les examinateurs.
4. Coachs validés à Paris.
