# Charte One Sport

- **Couleurs** : bleu nuit `#0B1929`, orange `#FD6A03` (action), blanc, gris `#F3F6F9`. Texte sur bouton orange : bleu nuit. Orange sur fond blanc pour du texte : `#B94A00`. Bleu `#2E86F0` réservé aux données des espaces connectés.
- **Police** : Archivo, hébergée dans `/fonts`. Titres : graisse 800, largeur 112 %. Texte : graisse normale.
- **Fonds** : pages publiques claires avec en-tête bleu nuit, espaces connectés bleu nuit.
- **Signature** : Analyser. Développer. Performer.
- **Noms** : One Sport (clubs), One Coach Academy, One Skills, One Sport Shop. Contact : contact@onesport.fr.

Fichiers communs : `os-theme.css` (styles), `os-shell.js` (en-tête, pied de page, langue), `os-i18n.js` (textes traduits).
Nouvelle page publique : charger `os-theme.css`, puis `os-i18n.js` et `os-shell.js` juste après `<body>`, et marquer les textes `data-t`.
À chaque mise en ligne : augmenter `?v=` des liens vers `os-theme.css` et `os-fonts.css` s’ils ont changé, et `CACHE_NAME` dans `ffp-sw.js`.
