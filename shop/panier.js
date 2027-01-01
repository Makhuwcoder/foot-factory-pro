// Panier de la boutique. Sans article en vente dans la base, la page reste en « Bientôt disponible ».
(function () {
  var demo = /[?&]demo/.test(location.search), q = new URLSearchParams(location.search), cat = null, panier = {}, t = OS.t, $ = function (s) { return document.querySelector(s); };
  var LOC = { fr: 'fr-FR', en: 'en-GB', es: 'es-ES', it: 'it-IT', ar: 'ar', zh: 'zh-CN' }, dlg;
  function eur(c) { return (c / 100).toLocaleString(LOC[OS.lang()] || 'fr-FR', { style: 'currency', currency: 'EUR' }); }
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function garder() { try { localStorage.setItem('os_panier', JSON.stringify(panier)); } catch (e) {} }
  function nb() { return Object.keys(panier).reduce(function (n, k) { return n + panier[k]; }, 0); }
  function art(id) { return cat.articles.find(function (a) { return a.id === id; }); }
  function carte(p) { return document.querySelector('.prod[data-ref="' + p + '"]'); }
  function nom(a) { var h = carte(a.produit); return h ? h.querySelector('h3').textContent : a.produit; }

  function ouvrirVente() {
    document.querySelectorAll('.prod').forEach(function (p) {
      var l = cat.articles.filter(function (a) { return a.produit === p.dataset.ref; }); if (!l.length) return;
      var f = p.querySelector('.f'), sel = l.length > 1;
      f.innerHTML = '<strong></strong>' + (sel ? '<select class="in va"></select>' : '') + '<button class="btn btn-p btn-sm"></button>';
      var s = f.querySelector('select'), b = f.querySelector('button');
      function peindre() { var a = sel ? art(s.value) || l[0] : l[0]; f.querySelector('strong').textContent = eur(a.prix_cents); b.textContent = t('Ajouter au panier'); if (sel) s.setAttribute('aria-label', t('Taille ou modèle')); }
      if (sel) { s.innerHTML = l.map(function (a) { return '<option value="' + a.id + '">' + esc(a.variante) + '</option>'; }).join(''); s.onchange = peindre; }
      b.onclick = function () { var id = sel ? s.value : l[0].id; panier[id] = Math.min(20, (panier[id] || 0) + 1); garder(); rendre(); ouvrir(); };
      p._peindre = peindre; peindre();
    });
    var o = $('#ouverture'); if (o) o.hidden = true;
  }
  function ouvrir() { rendre(); if (!dlg.open) dlg.showModal(); }
  function rendre(msg) {
    Object.keys(panier).forEach(function (id) { if (!art(id)) delete panier[id]; });
    var n = nb(), fl = $('#panierBtn'); fl.hidden = !n; fl.innerHTML = '<span>' + esc(t('Panier')) + '</span><b>' + n + '</b>';
    var ids = Object.keys(panier), st = ids.reduce(function (s, id) { return s + art(id).prix_cents * panier[id]; }, 0), port = cat.franco_cents && st >= cat.franco_cents ? 0 : cat.port_cents;
    dlg.setAttribute('aria-label', t('Panier'));
    dlg.innerHTML = '<div class="pt"><h2>' + t('Panier') + '</h2><button class="px" data-x aria-label="' + esc(t('Fermer')) + '">✕</button></div>' + (!n ? '<p>' + t('Votre panier est vide.') + '</p>' :
      ids.map(function (id) { var a = art(id); return '<div class="pl"><div><b>' + esc(nom(a)) + '</b><span>' + esc(a.variante) + '</span>' + (a.personnalise ? '<span>' + t('Article personnalisé : ni repris, ni échangé') + '</span>' : '') + '</div><div class="pq"><button data-m="' + id + '" aria-label="' + esc(t('Retirer un')) + '">−</button><b>' + panier[id] + '</b><button data-p="' + id + '" aria-label="' + esc(t('Ajouter un')) + '">+</button></div><strong>' + eur(a.prix_cents * panier[id]) + '</strong></div>'; }).join('')
      + '<dl><dt>' + t('Livraison en France') + '</dt><dd>' + (port ? eur(port) : t('Offerte')) + '</dd><dt class="tt">' + t('Total TTC') + '</dt><dd class="tt">' + eur(st + port) + '</dd></dl>'
      + '<label class="pc"><input type="checkbox" id="cgv"> <span>' + t("J'accepte les conditions générales de vente.") + ' <a class="link" href="/ffp-legal.html" target="_blank">' + t('Lire') + '</a></span></label><p class="pm" role="alert">' + esc(msg || '') + '</p><button class="btn btn-p" data-go>' + t('Commander et payer') + '</button><p class="ph">' + t('Paiement sécurisé par Stripe. Vous avez 14 jours après réception pour changer d’avis, sauf article personnalisé.') + '</p>');
  }
  async function payer(b) {
    var m = dlg.querySelector('.pm'); if (!$('#cgv').checked) { m.textContent = t('Acceptez les conditions pour continuer.'); return; }
    if (demo) { m.textContent = t('Démonstration : aucun paiement.'); return; }
    b.disabled = true; m.textContent = '';
    try {
      var r = await FFP_DB.functions.invoke('boutique-paiement', { body: { articles: Object.keys(panier).map(function (id) { return { id: id, qte: panier[id] }; }), cgv: true, langue: OS.lang() } });
      if (r.error || !r.data || !/^https:\/\/checkout\.stripe\.com\//.test(r.data.url)) throw r.error || new Error();
      location.href = r.data.url;
    } catch (e) { b.disabled = false; m.textContent = t('Le paiement ne répond pas ou un article n’est plus disponible. Réessayez dans un instant.'); }
  }
  async function charger() {
    if (demo) { var v = function (p, vr, c, x) { return { id: p + vr, produit: p, variante: vr, prix_cents: c, personnalise: !!x }; }; return { ouverte: true, port_cents: 490, franco_cents: 8000, articles: [v('p5', 'S', 5990), v('p5', 'M', 5990), v('p5', 'L', 5990), v('p4', '', 2990), v('p11', '', 1990), v('p6', '', 6490)] }; }
    if (!FFP_DB) return null; var r = await FFP_DB.rpc('shop_catalogue'); if (r.error) throw r.error; return r.data;
  }
  async function debut() {
    if (q.get('commande')) { var ok = $('#commandeOk'); ok.hidden = false; ok.querySelector('b').textContent = /^OS-[A-Z2-9]{8}$/.test(q.get('commande')) ? q.get('commande') : ''; try { localStorage.removeItem('os_panier'); } catch (e) {} }
    try { cat = await charger(); } catch (e) { return; }
    if (!cat || !cat.articles || !cat.articles.length) return;
    try { var g = JSON.parse(localStorage.getItem('os_panier') || '{}'); Object.keys(g).forEach(function (k) { if (art(k) && g[k] > 0) panier[k] = Math.min(20, Math.floor(g[k])); }); } catch (e) {}
    var fl = document.createElement('button'); fl.id = 'panierBtn'; fl.className = 'btn btn-p'; fl.onclick = ouvrir; document.body.append(fl);
    dlg = document.createElement('dialog'); dlg.id = 'panier'; document.body.append(dlg);
    dlg.addEventListener('click', function (e) {
      if (e.target === dlg || e.target.closest('[data-x]')) return dlg.close(); var b = e.target.closest('button'); if (!b) return;
      var coche = $('#cgv') && $('#cgv').checked, plus = b.dataset.p, moins = b.dataset.m;
      if (plus) panier[plus] = Math.min(20, panier[plus] + 1); else if (moins) { panier[moins]--; if (panier[moins] < 1) delete panier[moins]; } else if ('go' in b.dataset) return payer(b); else return;
      garder(); rendre(); if (coche && $('#cgv')) $('#cgv').checked = true; var f = dlg.querySelector('[data-' + (plus ? 'p="' + plus : 'm="' + moins) + '"]') || dlg.querySelector('[data-x]'); f.focus();
    });
    ouvrirVente(); rendre(); if (q.get('panier') && nb()) ouvrir();
    document.addEventListener('os:lang', function () { document.querySelectorAll('.prod').forEach(function (p) { if (p._peindre) p._peindre(); }); rendre(); });
  }
  debut();
})();
