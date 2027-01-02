# Boutique One Sport : partie serveur

Rien n'est encore installé : à faire quand la base Supabase est de retour.

1. Appliquer `migrations/20270101220000_boutique.sql`.
2. Déployer les cinq fonctions `boutique-*` sans vérification JWT (chacune contrôle elle-même ses accès).
3. Secrets à définir dans Supabase, jamais dans ce dépôt public : `STRIPE_SECRET_KEY`, `STRIPE_BOUTIQUE_WEBHOOK_SECRET`, `RESEND_API_KEY`, `PRINTFUL_TOKEN`, `PRINTFUL_STORE_ID`, `PRINTFUL_WEBHOOK_TOKEN`, et si besoin `BOUTIQUE_FROM`, `BOUTIQUE_ALERTE`.
4. Stripe : webhook vers `boutique-webhook` (`checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.expired`).
5. Printful : webhook vers `boutique-fournisseur?jeton=…` (`package_shipped`, `package_returned`, `order_failed`, `order_canceled`, `order_put_hold`). La référence d'un article est son « external variant ID ».
6. Essai complet en mode test, puis ouverture dans l'administration, onglet Réglages.

Tests : `PGURL=postgres://… node --test supabase/tests/boutique.test.mjs` sur une base vide et jetable.

# Carte des clubs

Appliquer `migrations/20270102010000_carte_clubs.sql` (vérifier avant que `clubs.id` est bien de type `uuid`). Les directeurs placent ensuite leur club depuis `/ffp-carte-club.html` ; la page Clubs lit `clubs_affilies()`.
