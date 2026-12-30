// ══════════════════════════════════════════════════════
// ONE SPORT — SERVICE WORKER v2
// Offline support renforcé + cache management
// ══════════════════════════════════════════════════════

var CACHE_NAME = 'ffp-v49';

// App shell : pages et fichiers essentiels pour un fonctionnement hors-ligne réel
var APP_SHELL = [
  '/',
  '/index.html',
  '/ffp-accueil.html',
  '/academy/index.html',
  '/ffp-data-manager.html',
  '/os-theme.css',
  '/os-fonts.css',
  '/os-shell.js',
  '/os-i18n.js',
  '/fonts/montserrat-latin-wght-normal.woff2',
  '/fonts/raleway-latin-wght-normal.woff2',
  '/logo-one-sport-header-white.webp',
  '/logo-one-sport-header-white-s.webp',
  '/ffp-login.html',
  '/ffp-dashboard.html',
  '/ffp-coach.html',
  '/ffp-parents.html',
  '/ffp-joueur.html',
  '/ffp-vie-club.html',
  '/ffp-demo.html',
  '/ffp-pricing.html',
  '/ffp-bilan.html',
  '/ffp-match.html',
  '/ffp-competition.html',
  '/ffp-convocations.html',
  '/ffp-messagerie.html',
  '/ffp-media.html',
  '/ffp-analyse-video.html',
  '/ffp-guide.html',
  '/ffp-register-club.html',
  '/ffp-subscribe.html',
  '/ffp-bienvenue.html',
  '/shop/index.html',
  '/i18n.js',
  '/fb-i18n.js',
  '/ffp-stripe.js',
  '/ffp-supabase.js',
  '/ffp-auth.js',
  '/ffp-coach.js',
  '/logo.png',
  '/favicon.png',
  '/ffp-icon-192.png',
  '/ffp-icon-512.png',
  '/apple-touch-icon.png',
  '/logo-one-sport-shop.png',
  '/logo-one-sport-football.png',
  '/ffp-manifest.json'
];

// Install: mise en cache de l'app shell (fichier par fichier, tolérant aux 404)
self.addEventListener('install', function(event){
  event.waitUntil(
    caches.open(CACHE_NAME).then(function(cache){
      return Promise.all(APP_SHELL.map(function(url){
        return cache.add(url).catch(function(){
          // fichier absent ou en erreur : on l'ignore, ça ne bloque pas l'install
        });
      }));
    })
  );
  self.skipWaiting();
});

// Activate: nettoyage des anciens caches (ffp-v1, etc.)
self.addEventListener('activate', function(event){
  event.waitUntil(
    caches.keys().then(function(names){
      return Promise.all(names.filter(function(name){
        return name !== CACHE_NAME;
      }).map(function(name){
        return caches.delete(name);
      }));
    })
  );
  self.clients.claim();
});

// Fetch
self.addEventListener('fetch', function(event){
  var req = event.request;

  // Ne jamais intercepter les requêtes non-GET (paiements Stripe, écritures Supabase, etc.)
  if (req.method !== 'GET') return;

  var url = req.url;
  var isSameOrigin = url.indexOf(self.location.origin) === 0;

  // Pages, scripts et styles : réseau d'abord, cache seulement hors connexion.
  // (Avant v48 le cache passait en premier : les visiteurs voyaient toujours la version précédente.)
  var isPage = req.mode === 'navigate' || url.split('?')[0].endsWith('.html');
  if (isSameOrigin && (isPage || /\.(js|css)(\?|$)/.test(url))) {
    event.respondWith(
      fetch(req).then(function(response){
        if (response && response.status === 200) {
          var clone = response.clone();
          caches.open(CACHE_NAME).then(function(cache){ cache.put(req, clone); });
        }
        return response;
      }).catch(function(){
        return caches.match(req, { ignoreSearch: isPage }).then(function(cached){
          return cached || (isPage ? caches.match('/index.html') : Response.error());
        });
      })
    );
    return;
  }

  // Images et polices locales : cache d'abord, mise à jour en arrière-plan
  if (isSameOrigin && /\.(png|jpg|jpeg|webp|svg|woff2)(\?|$)/.test(url)) {
    event.respondWith(
      caches.match(req).then(function(cached){
        var networkFetch = fetch(req).then(function(response){
          if (response && response.status === 200) {
            var clone = response.clone();
            caches.open(CACHE_NAME).then(function(cache){ cache.put(req, clone); });
          }
          return response;
        }).catch(function(){ return cached; });
        return cached || networkFetch;
      })
    );
    return;
  }

  // Google Fonts / CDN : network-first, cache en secours
  if (url.indexOf('fonts.googleapis') !== -1 || url.indexOf('fonts.gstatic') !== -1) {
    event.respondWith(
      fetch(req).then(function(response){
        var clone = response.clone();
        caches.open(CACHE_NAME).then(function(cache){ cache.put(req, clone); });
        return response;
      }).catch(function(){
        return caches.match(req);
      })
    );
    return;
  }

  // Tout le reste (Supabase, Stripe, API externes) : réseau uniquement, jamais de cache
});
