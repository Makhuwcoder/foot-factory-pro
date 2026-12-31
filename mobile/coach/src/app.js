import L from 'leaflet';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { live, db } from './api.js';
import { demo } from './demo.js';

const DEMO = new URLSearchParams(location.search).has('demo');
const NATIVE = Capacitor.isNativePlatform();
const api = DEMO ? demo : live;
const SITE = 'https://www.onesport.fr';
const STRIPE_PK = 'pk_live_51NIpIDFrZ51E91QlnREDH6F18d0S02ZO5QL9NnXQiwLOBDcEhxbzZJoSJSDByxpdz7mfWY7LEZDzRaSxnbWSiXsz00K7MCvKRK';
const Stripe = registerPlugin('Stripe'), Browser = registerPlugin('Browser'), App = registerPlugin('App');
const PARIS = [48.8566, 2.3522];

// ───────── état ─────────
const st = { session: null, coach: null, space: 'famille', tab: 'trouver', stack: [], sessions: null, q: '', disc: '', map: false, book: null, bookings: null, seg: 'avenir', notifs: [], mySessions: null, slotSession: null, after: null };
const $ = (s, r = document) => r.querySelector(s);
const view = $('#view'), bar = $('#bar'), tabs = $('#tabs'), dlg = $('#dlg');
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const eur = c => ((c || 0) / 100).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', minimumFractionDigits: c % 100 ? 2 : 0 });
const dt = (iso, o) => new Date(iso).toLocaleString('fr-FR', o);
const hour = iso => dt(iso, { hour: '2-digit', minute: '2-digit' });
const dayL = iso => { const s = dt(iso, { weekday: 'long', day: 'numeric', month: 'long' }); return s[0].toUpperCase() + s.slice(1); };
const fold = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const stars = n => `<span class="stars" role="img" aria-label="${n} sur 5">${'★'.repeat(Math.round(n))}<i>${'★'.repeat(5 - Math.round(n))}</i></span>`;
const plural = (n, w) => n + ' ' + w + (n > 1 ? 's' : '');
const I = {
  trouver: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>', seances: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>', compte: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>', creneaux: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  cloche: '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4"/>', retour: '<path d="m15 5-7 7 7 7"/>', lieu: '<path d="M12 21s7-6 7-11a7 7 0 0 0-14 0c0 5 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/>', carte: '<path d="m3 6 6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14"/>', liste: '<path d="M4 6h16M4 12h16M4 18h16"/>', suite: '<path d="m9 5 7 7-7 7"/>'
};
const ic = n => `<svg viewBox="0 0 24 24" aria-hidden="true">${I[n]}</svg>`;
const photo = (c, cls = '') => /^https:\/\//.test(c.photo_url || '') ? `<img class="ph ${cls}" src="${esc(c.photo_url)}" alt="">` : `<span class="ph ${cls}" aria-hidden="true">${esc((c.display_name || '?').trim().split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase())}</span>`;
const priceFor = (s, n) => ((s.pricing_tiers || []).find(t => n >= t.min && n <= t.max) || { price: s.price_per_person_cents }).price;
const minPrice = s => Math.min(...(s.pricing_tiers || []).map(t => t.price), s.price_per_person_cents);
const empty = (t, p, btn = '') => `<div class="empty"><h2>${t}</h2><p>${p}</p>${btn}</div>`;
const load = '<div class="load" role="status"><span></span><span></span><span></span><b class="sr">Chargement</b></div>';
const field = (id, label, type, extra = '') => `<label class="f" for="${id}">${label}</label><input class="in" id="${id}" type="${type}" ${extra}>`;
let toastT; function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 4200); }
function human(e) {
  const m = String((e && e.message) || e);
  if (/Invalid login/i.test(m)) return 'E-mail ou mot de passe incorrect.';
  if (/already registered/i.test(m)) return 'Un compte existe déjà avec cet e-mail. Connectez-vous.';
  if (/Email not confirmed/i.test(m)) return 'Confirmez d’abord votre e-mail avec le lien reçu.';
  if (/fetch|network|Load failed/i.test(m)) return 'Connexion impossible. Vérifiez votre réseau, puis réessayez.';
  if (/rate limit|security purposes/i.test(m)) return 'Trop de demandes. Patientez une minute, puis réessayez.';
  return /[éèà]|\b(le|la|les|votre|ce|est)\b/i.test(m) ? m : 'Une erreur est survenue. Réessayez dans un instant.';
}
const openUrl = u => NATIVE ? Browser.open({ url: u, presentationStyle: 'popover' }) : window.open(u, '_blank', 'noopener');
function ask(title, body, yes, danger) {
  return new Promise(r => {
    dlg.innerHTML = `<form method="dialog"><h2>${title}</h2><p>${body}</p><div class="row"><button class="btn b2" value="0">Retour</button><button class="btn ${danger ? 'bd' : 'b1'}" value="1">${yes}</button></div></form>`;
    dlg.returnValue = '0'; dlg.onclose = () => r(dlg.returnValue === '1'); dlg.showModal();
  });
}

// ───────── navigation ─────────
const TABS = { famille: [['trouver', 'Trouver'], ['seances', 'Séances'], ['compte', 'Compte']], coach: [['seances', 'Séances'], ['creneaux', 'Créneaux'], ['compte', 'Compte']] };
let ticket = 0, mapObj = null;
function go(name, arg) { st.stack.push([name, arg]); draw(); }
function back() { if (dlg.open) return dlg.close(); if (st.stack.length) { st.stack.pop(); draw(); return true; } if (st.tab !== TABS[st.space][0][0]) { setTab(TABS[st.space][0][0]); return true; } return false; }
function setTab(t) { st.tab = t; st.stack = []; st.seg = 'avenir'; draw(); }
function chrome(title) {
  const deep = st.stack.length, n = st.notifs.filter(x => !x.is_read).length;
  bar.innerHTML = (DEMO ? '<p class="demo">Démonstration : coachs et séances fictifs</p>' : '') + `<div class="bar">${deep ? `<button class="ib" data-a="back" aria-label="Retour">${ic('retour')}</button>` : '<img src="logo.webp" alt="One Sport" width="54" height="36">'}<h1>${title}</h1>${st.session && !deep ? `<button class="ib" data-a="notifs" aria-label="Notifications${n ? ', ' + n + ' non lues' : ''}">${ic('cloche')}${n ? `<b>${n > 9 ? '9+' : n}</b>` : ''}</button>` : '<span class="ib"></span>'}</div>`;
  tabs.innerHTML = TABS[st.space].map(([k, l]) => `<button data-a="tab" data-v="${k}" ${k === st.tab ? 'aria-current="page"' : ''}>${ic(k)}<span>${l}</span></button>`).join('');
}
async function draw() {
  const me = ++ticket, top = st.stack[st.stack.length - 1], name = top ? top[0] : (st.space === 'coach' ? 'coach_' : '') + st.tab, s = SCREENS[name];
  if (mapObj) { mapObj.remove(); mapObj = null; }
  chrome(s.title); view.className = 'v-' + name; view.innerHTML = load; scrollTo(0, 0);
  try { const html = await s.html(top && top[1]); if (me !== ticket) return; view.innerHTML = html; if (s.after) s.after(top && top[1]); }
  catch (e) { console.error(e); if (me === ticket) view.innerHTML = empty('Impossible d’afficher cette page', esc(human(e)), '<button class="btn b1" data-a="retry">Réessayer</button>'); }
}
const needLogin = txt => empty('Connectez-vous', txt, '<button class="btn b1" data-a="login">Se connecter ou créer un compte</button>');

// ───────── écrans famille ─────────
function coachesOf(rows) { const m = new Map(); rows.forEach(r => { const c = r.academy_coaches; if (!c) return; if (!m.has(c.id)) m.set(c.id, { ...c, ses: [] }); m.get(c.id).ses.push(r); }); return [...m.values()]; }
const discs = c => [...new Set([...(c.disciplines || []), ...c.ses.map(s => s.discipline)].filter(Boolean))];
function found() { const q = fold(st.q).split(/\s+/).filter(Boolean); return coachesOf(st.sessions).filter(c => (!st.disc || discs(c).includes(st.disc)) && q.every(w => fold([c.display_name, ...discs(c), ...c.ses.map(s => s.location_label + ' ' + s.title)].join(' ')).includes(w))); }
const card = c => `<button class="card coach" data-a="coach" data-v="${esc(c.id)}">${photo(c)}<span class="tx"><b>${esc(c.display_name)}</b><span class="or">${esc(discs(c).join(', '))}</span><span class="pl">${ic('lieu')}${esc([...new Set(c.ses.map(s => s.location_label).filter(Boolean))].join(', '))}</span><span class="ft">${c.total_reviews ? `${stars(c.average_rating)} ${String(c.average_rating).replace('.', ',')} (${c.total_reviews} avis)` : 'Pas encore d’avis'}<strong>dès ${eur(Math.min(...c.ses.map(minPrice)))}</strong></span></span></button>`;
function results() {
  const l = found(), box = $('#res'); if (!box) return;
  if (mapObj) { mapObj.remove(); mapObj = null; }
  if (!l.length) { box.innerHTML = empty('Aucun coach trouvé', 'Essayez une autre discipline ou un autre arrondissement.', '<button class="btn b2" data-a="clear">Effacer la recherche</button>'); return; }
  if (!st.map) { box.innerHTML = `<p class="cnt">${plural(l.length, 'coach')}</p>` + l.map(card).join(''); return; }
  box.innerHTML = '<div id="map" aria-label="Carte des coachs"></div><p class="hint">Touchez un point pour voir le coach.</p><div id="pick"></div>';
  mapObj = L.map('map').setView(PARIS, 11);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap', maxZoom: 19 }).addTo(mapObj);
  const pts = []; l.forEach(c => c.ses.forEach(s => { if (s.location_lat == null) return; pts.push([s.location_lat, s.location_lng]); L.marker([s.location_lat, s.location_lng], { title: c.display_name, icon: L.divIcon({ className: 'pin', iconSize: [30, 30] }) }).addTo(mapObj).on('click', () => { $('#pick').innerHTML = card(c); $('#pick').scrollIntoView({ block: 'nearest' }); }); }));
  if (pts.length) mapObj.fitBounds(pts, { padding: [40, 40], maxZoom: 13 });
}
const SCREENS = {
  trouver: {
    title: 'Trouver un coach',
    async html() {
      st.sessions = await api.sessions();
      if (!st.sessions.length) return empty('L’ouverture commence à Paris', 'Les premiers coachs sont en cours de vérification. Laissez votre e-mail pour être prévenu dès qu’un coach est disponible.', `<form data-f="wait">${field('we', 'E-mail', 'email', 'autocomplete="email" required')}<button class="btn b1">Me prévenir</button></form>`);
      const d = [...new Set(coachesOf(st.sessions).flatMap(discs))].sort((a, b) => a.localeCompare(b));
      return `<div class="find"><label class="sr" for="q">Rechercher</label><input class="in" id="q" type="search" placeholder="Discipline, coach, arrondissement" value="${esc(st.q)}"><button class="btn b2 sq" data-a="map" aria-label="${st.map ? 'Voir la liste' : 'Voir la carte'}">${ic(st.map ? 'liste' : 'carte')}</button></div>
        <div class="chips">${['', ...d].map(x => `<button class="chip" data-a="disc" data-v="${esc(x)}" aria-pressed="${st.disc === x}">${esc(x) || 'Toutes'}</button>`).join('')}</div><div id="res"></div>`;
    },
    after() { results(); }
  },
  coach: {
    title: 'Profil du coach',
    async html(id) {
      const c = await api.coach(id); if (!c) return empty('Profil indisponible', 'Ce coach n’accepte pas de réservation pour le moment.');
      st.cur = c;
      return `<section class="head">${photo(c, 'xl')}<div><h2>${esc(c.display_name)}</h2><p>${esc(c.academy_academies.academy_name)}</p><p>${c.total_reviews ? stars(c.average_rating) + ' ' + String(c.average_rating).replace('.', ',') + ', ' + c.total_reviews + ' avis' : 'Pas encore d’avis'}</p></div></section>
        <p class="okline">Diplômes et assurance contrôlés par One Sport</p>
        <p class="bio">${esc(c.bio)}</p>${c.sport_cv ? `<details><summary>Parcours</summary><p class="bio">${esc(c.sport_cv)}</p></details>` : ''}
        <h3>Séances proposées</h3>${c.sessions.length ? c.sessions.map(s => `<article class="card ses"><div><b>${esc(s.title)}</b><p>${s.duration_minutes} min, ${s.max_participants > 1 ? `${s.min_participants} à ${s.max_participants} participants` : 'individuel'}</p><p class="pl">${ic('lieu')}${esc(s.location_label)}</p></div><div class="r"><strong>${eur(minPrice(s))}</strong><small>${s.max_participants > 1 ? 'par personne, dès' : 'la séance'}</small><button class="btn b1 sm" data-a="book" data-v="${esc(s.id)}">Réserver</button></div></article>`).join('') : '<p>Aucune séance ouverte pour le moment.</p>'}
        <h3>Avis des familles</h3>${c.reviews.length ? c.reviews.map(r => `<article class="rev">${stars(r.rating)} <small>${dt(r.created_at, { month: 'long', year: 'numeric' })}</small>${r.comment ? `<p>${esc(r.comment)}</p>` : ''}</article>`).join('') : '<p>Les avis apparaissent après les premières séances.</p>'}
        <button class="lk" data-a="report" data-v="${esc(c.id)}">Signaler ce profil ou un avis</button>`;
    }
  },
  reserver: {
    title: 'Réserver',
    async html() { const b = st.book; b.slots = await api.slots(b.s.id); return b.slots.length ? '<div id="bk"></div>' : empty('Aucun créneau ouvert', 'Ce coach n’a pas encore publié de nouveau créneau pour cette séance.', '<button class="btn b2" data-a="back">Voir les autres séances</button>'); },
    after() { if ($('#bk')) bookForm(); }
  },
  paiement: { title: 'Paiement', html: () => `<section class="sum">${summary()}</section><div id="pe"></div><p class="msg" id="pm" role="alert"></p><button class="btn b1 full" data-a="paynow">Payer ${eur(st.book.total)}</button><p class="hint">Paiement traité par Stripe. One Sport ne conserve pas vos coordonnées bancaires.</p>`, after: mountCard },
  confirme: { title: 'C’est réservé', html: () => `<div class="done"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 13 4 4L19 7"/></svg><h2>Votre séance est réservée</h2></div><section class="sum">${summary()}</section><p class="hint">Le coach est prévenu. Annulation remboursée jusqu’à 24 h avant la séance.</p><button class="btn b1 full" data-a="tab" data-v="seances">Voir mes séances</button>` },
  seances: {
    title: 'Mes séances',
    async html() {
      if (!st.session) return needLogin('Retrouvez ici vos séances à venir et passées.');
      const rows = await api.myBookings(st.session.user.id); st.bookings = rows;
      const { next, past } = split(rows), l = st.seg === 'avenir' ? next : past;
      return seg([['avenir', 'À venir', next.length], ['passees', 'Passées', past.length]]) + (l.length ? l.map(b => row(b, false)).join('') : st.seg === 'avenir' ? empty('Aucune séance à venir', 'Choisissez un coach et réservez votre première séance.', '<button class="btn b1" data-a="tab" data-v="trouver">Trouver un coach</button>') : empty('Aucune séance passée', 'Vos séances terminées ou annulées s’afficheront ici.'));
    }
  },
  compte: { title: 'Mon compte', html: account }, coach_compte: { title: 'Mon compte', html: account },
  notifs: {
    title: 'Notifications',
    async html() { const l = st.notifs; const un = l.filter(n => !n.is_read).map(n => n.id); if (un.length) api.readNotifs(un).then(() => st.notifs = l.map(n => ({ ...n, is_read: true }))); return l.length ? l.map(n => `<article class="card nt ${n.is_read ? '' : 'new'}"><p>${esc(n.message)}</p><small>${dayL(n.created_at)}, ${hour(n.created_at)}</small></article>`).join('') : empty('Aucune notification', 'Les confirmations et annulations de séance s’afficheront ici.'); }
  },
  connexion: {
    title: 'Connexion',
    html: up => `<div class="seg"><button data-a="auth" data-v="" aria-pressed="${!up}">Se connecter</button><button data-a="auth" data-v="1" aria-pressed="${!!up}">Créer un compte</button></div>
      <form data-f="${up ? 'signup' : 'login'}">${up ? field('pr', 'Prénom', 'text', 'autocomplete="given-name" required') + field('no', 'Nom', 'text', 'autocomplete="family-name" required') : ''}${field('em', 'E-mail', 'email', 'autocomplete="email" required')}${field('pw', 'Mot de passe' + (up ? ' (8 caractères au moins)' : ''), 'password', `autocomplete="${up ? 'new' : 'current'}-password" ${up ? 'minlength="8"' : ''} required`)}<p class="msg" role="alert"></p><button class="btn b1 full">${up ? 'Créer mon compte' : 'Me connecter'}</button></form>
      ${up ? `<p class="hint">Le compte est ouvert par un adulte : parent, joueur majeur ou coach. En le créant, vous acceptez les <button class="lk in-l" data-a="url" data-v="/ffp-legal.html">conditions et la politique de confidentialité</button>.</p>` : '<button class="lk" data-a="forgot">Mot de passe oublié</button>'}`
  },
  motdepasse: { title: 'Nouveau mot de passe', html: () => `<form data-f="newpw">${field('np', 'Choisissez un mot de passe (8 caractères au moins)', 'password', 'autocomplete="new-password" minlength="8" required')}<p class="msg" role="alert"></p><button class="btn b1 full">Enregistrer</button></form>` },
  avis: { title: 'Votre avis', html: id => { const b = st.bookings.find(b => b.id === id); return `<form data-f="review" data-v="${esc(id)}"><p>${esc(b.academy_sessions.title)}, ${dayL(b.academy_availabilities.start_time)}</p><fieldset class="pick"><legend>Note</legend>${[5, 4, 3, 2, 1].map(n => `<input type="radio" name="n" id="n${n}" value="${n}" required><label for="n${n}"><span class="sr">${n} sur 5</span>★</label>`).join('')}</fieldset><label class="f" for="co">Commentaire (facultatif)</label><textarea class="in" id="co" rows="4" maxlength="600"></textarea><p class="hint">N’indiquez pas le nom d’un enfant.</p><p class="msg" role="alert"></p><button class="btn b1 full">Envoyer</button></form>`; } },

  // ───────── écrans coach ─────────
  coach_seances: {
    title: 'Mes séances',
    async html() {
      const c = st.coach, rows = await api.coachBookings(c.id, st.session.user.id); st.bookings = rows;
      const { next, past } = split(rows), l = st.seg === 'avenir' ? next : past, now = new Date();
      const month = rows.filter(b => b.payment_status === 'paid' && b.academy_availabilities && dt(b.academy_availabilities.start_time, { month: 'numeric', year: 'numeric' }) === dt(now, { month: 'numeric', year: 'numeric' })).reduce((t, b) => t + (b.coach_payout_cents || 0), 0);
      return coachState() + `<dl class="kpi"><div><dt>Ce mois-ci, net</dt><dd>${eur(month)}</dd></div><div><dt>À venir</dt><dd>${next.length}</dd></div><div><dt>Note</dt><dd>${c.average_rating ? String(c.average_rating).replace('.', ',') : '–'}</dd></div></dl>` + seg([['avenir', 'À venir', next.length], ['passees', 'Passées', past.length]]) + (l.length ? l.map(b => row(b, true)).join('') : st.seg === 'avenir' ? empty('Aucune séance à venir', 'Publiez des créneaux pour que les familles puissent réserver.', '<button class="btn b1" data-a="tab" data-v="creneaux">Ajouter des créneaux</button>') : empty('Aucune séance passée', 'Vos séances terminées ou annulées s’afficheront ici.'));
    }
  },
  coach_creneaux: {
    title: 'Mes créneaux',
    async html() {
      const l = st.mySessions = await api.coachSessions(st.coach.id);
      if (!l.length) return empty('Créez d’abord une séance', 'Vos séances (titre, lieu, prix) se créent sur le site, dans votre espace Academy.', '<button class="btn b1" data-a="url" data-v="/academy/enregistrement.html?login=1">Ouvrir mon espace Academy</button>');
      if (!l.some(s => s.id === st.slotSession)) st.slotSession = l[0].id;
      const sl = await api.slots(st.slotSession, true), s = l.find(s => s.id === st.slotSession), d = new Date(Date.now() + 864e5), iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      let last = '';
      return `<form class="card" data-f="slot"><label class="f" for="ss">Séance</label><select class="in" id="ss">${l.map(x => `<option value="${esc(x.id)}" ${x.id === s.id ? 'selected' : ''}>${esc(x.title)} (${x.duration_minutes} min)</option>`).join('')}</select><div class="two"><div>${field('sd', 'Date', 'date', `value="${iso}" required`)}</div><div>${field('sh', 'Heure', 'time', 'value="17:00" required')}</div></div><label class="f" for="sr">Répétition</label><select class="in" id="sr"><option value="1">Une seule fois</option>${[4, 8, 12].map(n => `<option value="${n}">Chaque semaine, ${n} semaines</option>`).join('')}</select><p class="msg" role="alert"></p><button class="btn b1 full">Ajouter</button></form>
        <h3>Créneaux publiés</h3>${sl.length ? sl.map(a => { const k = dayL(a.start_time), h = k !== last ? `<h4>${k}</h4>` : ''; last = k; return h + `<div class="slot"><b>${hour(a.start_time)} – ${hour(a.end_time)}</b>${a.is_booked ? '<span class="tag ok">Réservé</span>' : `<button class="lk" data-a="delslot" data-v="${esc(a.id)}" aria-label="Supprimer le créneau de ${hour(a.start_time)}">Supprimer</button>`}</div>`; }).join('') : '<p>Aucun créneau à venir pour cette séance.</p>'}`;
    },
    after() { const e = $('#ss'); if (e) e.onchange = () => { st.slotSession = e.value; draw(); }; }
  }
};
function coachState() {
  const c = st.coach, a = c.academy_academies || {};
  if (c.documents_status !== 'approved' || a.verification_status !== 'verified') return `<div class="note"><p>Votre dossier est en cours de vérification. Votre profil sera visible des familles une fois vos documents validés.</p><button class="lk" data-a="url" data-v="/academy/enregistrement.html?login=1">Voir mon dossier</button></div>`;
  if (!a.stripe_onboarding_complete) return '<div class="note"><p>Configurez vos paiements pour recevoir des réservations.</p><button class="btn b1 sm" data-a="stripe" data-v="">Configurer</button></div>';
  return '';
}
const seg = l => `<div class="seg">${l.map(([k, t, n]) => `<button data-a="seg" data-v="${k}" aria-pressed="${st.seg === k}">${t}${n ? ` (${n})` : ''}</button>`).join('')}</div>`;
function split(rows) {
  const now = new Date(), s = b => b.academy_availabilities ? new Date(b.academy_availabilities.start_time) : new Date(b.created_at);
  const vis = rows.filter(b => b.payment_status !== 'failed'), up = b => b.booking_status === 'confirmed' && b.payment_status === 'paid' && s(b) >= now;
  return { next: vis.filter(up).sort((a, b) => s(a) - s(b)), past: vis.filter(b => !up(b)).sort((a, b) => s(b) - s(a)) };
}
function row(b, asCoach) {
  const a = b.academy_availabilities, s = b.academy_sessions || {}, t = a && new Date(a.start_time), fut = t && t > new Date() && b.booking_status === 'confirmed' && b.payment_status === 'paid';
  const lab = String(b.booking_status).startsWith('cancelled') ? ['Annulée', 'no'] : b.booking_status === 'completed' ? ['Terminée', ''] : b.booking_status === 'no_show' ? ['Absence', 'no'] : b.payment_status === 'pending' ? ['Paiement en attente', 'no'] : ['Confirmée', 'ok'];
  const names = (b.participant_names || []).join(', ') || plural(b.participants_count, 'participant');
  return `<article class="card bk"><div class="date"><b>${t ? t.getDate() : '–'}</b><span>${t ? dt(t, { month: 'short' }) : ''}</span></div><div class="tx"><b>${esc(asCoach ? names : s.title)}</b><p>${t ? dt(t, { weekday: 'long' }) + ', ' + hour(a.start_time) + ' – ' + hour(a.end_time) : ''}</p><p>${esc(asCoach ? s.title : (b.academy_coaches || {}).display_name)}</p>${s.location_label ? `<p class="pl">${ic('lieu')}${esc(s.location_label)}</p>` : ''}<p class="ft"><span class="tag ${lab[1]}">${lab[0]}</span><strong>${asCoach ? eur(b.coach_payout_cents) + ' net' : eur(b.amount_total_cents) + (b.payment_status === 'refunded' ? ' remboursés' : '')}</strong></p>${fut ? `<button class="lk" data-a="cancel" data-v="${esc(b.id)}">Annuler la séance</button>` : ''}${b.booking_status === 'completed' ? (b.review ? `<p>${stars(b.review.rating)} ${esc(b.review.comment)}</p>` : `<button class="lk" data-a="avis" data-v="${esc(b.id)}">${asCoach ? 'Noter cette famille' : 'Donner mon avis'}</button>`) : ''}</div></article>`;
}
async function account() {
  const li = (a, v, t) => `<button class="li" data-a="${a}" data-v="${v}">${t}${ic('suite')}</button>`;
  const info = `<h3>Informations</h3><div class="list">${li('url', '/ffp-legal.html', 'Conditions et confidentialité')}${li('mail', 'Question sur One Coach', 'Nous écrire')}</div>`;
  if (!st.session) return needLogin('Un seul compte pour réserver ou pour proposer vos séances.') + `<h3>Vous êtes coach ?</h3><div class="list">${li('url', '/academy/enregistrement.html', 'Créer mon Academy')}</div>` + info;
  const c = st.coach, done = c && (c.academy_academies || {}).stripe_onboarding_complete;
  return `<p class="who">${esc(st.session.user.email)}</p>${c ? `<div class="seg" role="group" aria-label="Espace"><button data-a="space" data-v="famille" aria-pressed="${st.space === 'famille'}">Espace famille</button><button data-a="space" data-v="coach" aria-pressed="${st.space === 'coach'}">Espace coach</button></div>` : ''}
    ${st.space === 'coach' ? `<h3>Mon Academy</h3><div class="list">${li('url', '/academy/enregistrement.html?login=1', 'Profil, documents et séances')}${c.role_in_academy === 'owner' ? li('stripe', done ? '1' : '', done ? 'Mes versements' : 'Configurer mes paiements') : ''}</div>` : c ? '' : `<h3>Vous êtes coach ?</h3><div class="list">${li('url', '/academy/enregistrement.html', 'Créer mon Academy')}</div>`}
    ${info}<div class="list">${li('logout', '', 'Me déconnecter')}${li('del', '', 'Supprimer mon compte')}</div>`;
}

// ───────── réservation et paiement ─────────
function summary() { const b = st.book; return `<p><b>${esc(b.s.title)}</b><br>${esc(b.c.display_name)}</p><p>${dayL(b.slot.start_time)}, ${hour(b.slot.start_time)}<br>${esc(b.s.location_label)}</p><p class="tot">${plural(b.n, 'participant')}<strong>${eur(b.total)}</strong></p>`; }
function bookForm() {
  const b = st.book, days = [...new Set(b.slots.map(s => dayL(s.start_time)))]; if (!days.includes(b.day)) { b.day = days[0]; b.slot = null; }
  const names = [...document.querySelectorAll('[data-n]')].map(e => e.value); if (names.length) b.names = names;
  b.total = priceFor(b.s, b.n) * b.n;
  $('#bk').innerHTML = `<h2>${esc(b.s.title)}</h2><p>${esc(b.c.display_name)}, ${b.s.duration_minutes} min, ${esc(b.s.location_label)}</p>
    <h3>Jour</h3><div class="chips">${days.map(d => `<button class="chip" data-a="bday" data-v="${esc(d)}" aria-pressed="${d === b.day}">${d}</button>`).join('')}</div>
    <h3>Heure</h3><div class="hours">${b.slots.filter(s => dayL(s.start_time) === b.day).map(s => `<button class="chip" data-a="bslot" data-v="${esc(s.id)}" aria-pressed="${!!b.slot && b.slot.id === s.id}">${hour(s.start_time)}</button>`).join('')}</div>
    ${b.s.max_participants > 1 ? `<h3>Participants</h3><div class="step"><button data-a="bn" data-v="-1" aria-label="Retirer un participant" ${b.n <= b.s.min_participants ? 'disabled' : ''}>−</button><b aria-live="polite">${b.n}</b><button data-a="bn" data-v="1" aria-label="Ajouter un participant" ${b.n >= b.s.max_participants ? 'disabled' : ''}>+</button><span>${eur(priceFor(b.s, b.n))} par personne</span></div>` : ''}
    <h3>${b.n > 1 ? 'Prénoms des joueurs' : 'Prénom du joueur'}</h3>${Array.from({ length: b.n }, (_, i) => `<input class="in" data-n aria-label="Prénom du joueur ${i + 1}" placeholder="${b.n > 1 ? 'Joueur ' + (i + 1) : ''}" maxlength="40" autocomplete="off" value="${esc((b.names || [])[i])}">`).join('')}
    <p class="hint">Seul le coach voit les prénoms. Annulation remboursée jusqu’à 24 h avant la séance.</p><p class="msg" id="bm" role="alert"></p>
    <div class="foot"><span>Total<strong>${eur(b.total)}</strong></span><button class="btn b1" data-a="bgo">${st.session ? 'Payer' : 'Continuer'}</button></div>`;
}
async function startPay(btn) {
  const b = st.book, names = [...document.querySelectorAll('[data-n]')].map(e => e.value.trim()); if (names.length) b.names = names;
  const m = $('#bm'); if (!b.slot) return m.textContent = 'Choisissez une heure.'; if (!b.names || b.names.length < b.n || b.names.slice(0, b.n).some(x => !x)) return m.textContent = 'Indiquez le prénom de chaque joueur.';
  b.names = b.names.slice(0, b.n);
  if (!st.session) { st.after = 'pay'; return go('connexion'); }
  btn && (btn.disabled = true);
  try {
    // Un paiement déjà préparé pour les mêmes choix est repris au lieu de bloquer le créneau deux fois.
    const key = [b.slot.id, b.n, b.names.join('|')].join('/');
    if (b.key !== key) { b.intent = await api.pay(b.slot.id, b.n, b.names); b.key = key; }
    if (b.intent.demo) return paid();
    if (!NATIVE) return go('paiement');
    await Stripe.initialize({ publishableKey: STRIPE_PK });
    await Stripe.createPaymentSheet({ paymentIntentClientSecret: b.intent.client_secret, merchantDisplayName: 'One Sport', returnURL: 'fr.onesport.coach://paiement', style: 'alwaysLight' });
    const r = await Stripe.presentPaymentSheet();
    if (r.paymentResult === 'paymentSheetCompleted') return paid();
    m.textContent = r.paymentResult === 'paymentSheetCanceled' ? 'Paiement interrompu. Aucun montant n’a été débité.' : 'Le paiement a échoué. Vérifiez votre carte, puis réessayez.';
  } catch (e) { console.error(e); m.textContent = human(e); b.key = null; }
  finally { btn && (btn.disabled = false); }
}
function paid() { st.stack = [['confirme']]; st.tab = 'seances'; refreshNotifs(); draw(); }
let web;
async function mountCard() {
  try {
    if (!window.Stripe) await new Promise((r, j) => { const s = document.createElement('script'); s.src = 'https://js.stripe.com/v3/'; s.onload = r; s.onerror = () => j(new Error('network')); document.head.append(s); });
    const s = window.Stripe(STRIPE_PK), el = s.elements({ clientSecret: st.book.intent.client_secret, locale: 'fr', appearance: { variables: { colorPrimary: '#FD6A03', colorText: '#0B1929', borderRadius: '10px' } } });
    el.create('payment').mount('#pe'); web = { s, el };
  } catch (e) { $('#pm').textContent = human(e); }
}
async function payNow(btn) {
  if (!web) return; btn.disabled = true; $('#pm').textContent = '';
  const { error, paymentIntent: p } = await web.s.confirmPayment({ elements: web.el, redirect: 'if_required', confirmParams: { return_url: location.origin + location.pathname } });
  btn.disabled = false;
  if (error) $('#pm').textContent = error.message; else if (p && ['succeeded', 'processing'].includes(p.status)) paid(); else $('#pm').textContent = 'Le paiement n’est pas terminé. Réessayez.';
}

// ───────── session ─────────
async function refreshNotifs() { if (!st.session) { st.notifs = []; return; } try { st.notifs = await api.notifs(); } catch (e) { st.notifs = []; } }
async function useSession(s) {
  st.session = s; st.coach = null;
  if (s) { const [c] = await Promise.all([api.myCoach(s.user.id).catch(() => null), refreshNotifs()]); st.coach = c; }
  if (!st.coach) st.space = 'famille';
}
async function logged(s) {
  await useSession(s); st.stack.pop();
  if (st.after === 'pay') { st.after = null; await draw(); return startPay($('[data-a=bgo]')); }
  if (st.coach) { st.space = 'coach'; return setTab('seances'); }
  draw();
}

// ───────── actions ─────────
const mail = (sub, body) => location.href = 'mailto:contact@onesport.fr?subject=' + encodeURIComponent(sub) + '&body=' + encodeURIComponent(body || '');
const ACT = {
  back, retry: draw, tab: v => setTab(v), notifs: () => go('notifs'), login: () => go('connexion'), url: v => openUrl(SITE + v), mail: v => mail(v),
  auth: v => { st.stack[st.stack.length - 1][1] = v; draw(); }, seg: v => { st.seg = v; draw(); }, space: v => { st.space = v; setTab(v === 'coach' ? 'seances' : 'trouver'); },
  disc: v => { st.disc = v; document.querySelectorAll('[data-a=disc]').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === v)); results(); }, map: () => { st.map = !st.map; draw(); }, clear: () => { st.q = st.disc = ''; draw(); },
  coach: v => go('coach', v), report: v => mail('Signalement', 'Profil concerné : ' + v + '\n\nDécrivez le problème :\n'),
  book: v => { const s = st.cur.sessions.find(s => s.id === v); st.book = { c: st.cur, s, n: s.min_participants || 1, slot: null }; go('reserver'); },
  bday: v => { st.book.day = v; st.book.slot = null; bookForm(); }, bslot: v => { st.book.slot = st.book.slots.find(s => s.id === v); bookForm(); }, bn: v => { st.book.n += +v; bookForm(); }, bgo: (v, b) => startPay(b), paynow: (v, b) => payNow(b),
  avis: v => go('avis', v),
  async cancel(id) {
    const b = st.bookings.find(b => b.id === id), co = st.space === 'coach', late = new Date(b.academy_availabilities.start_time) - Date.now() < 864e5;
    if (!await ask('Annuler cette séance ?', co ? 'La famille sera remboursée intégralement.' : late ? 'La séance a lieu dans moins de 24 h : elle ne sera pas remboursée.' : 'Vous serez remboursé intégralement.', 'Annuler la séance', true)) return;
    try { const r = await api.cancel(id); toast(r.message || 'Séance annulée.'); draw(); } catch (e) { toast(human(e)); }
  },
  async delslot(id) { if (!await ask('Supprimer ce créneau ?', 'Les familles ne pourront plus le réserver.', 'Supprimer', true)) return; try { await api.deleteSlot(id); toast('Créneau supprimé.'); draw(); } catch (e) { toast(human(e)); } },
  async stripe(v) { try { const r = await api.stripeLink(!!v); if (r.url) openUrl(r.url); } catch (e) { toast(human(e)); } },
  async logout() { await api.signOut(); await useSession(null); setTab('trouver'); },
  async del() { if (await ask('Supprimer votre compte ?', 'Votre compte, vos séances et vos avis seront effacés. Les factures sont conservées le temps imposé par la loi. La demande part par e-mail à notre équipe.', 'Demander la suppression', true)) mail('Suppression de compte', 'Merci de supprimer le compte One Coach associé à cette adresse : ' + st.session.user.email); },
  async forgot() { const e = $('#em'); if (!e.value || !e.checkValidity()) { $('.msg').textContent = 'Indiquez d’abord votre e-mail.'; return e.focus(); } try { await api.forgot(e.value.trim()); toast('Si un compte existe, un e-mail vient de partir.'); } catch (x) { $('.msg').textContent = human(x); } }
};
const FORM = {
  async wait() { await api.waitlist($('#we').value.trim()); view.innerHTML = empty('C’est noté', 'Vous recevrez un e-mail dès qu’un coach est disponible à Paris.'); },
  async login() { await logged(await api.signIn($('#em').value.trim(), $('#pw').value)); },
  async signup() { const e = $('#em').value.trim(), s = await api.signUp($('#pr').value.trim(), $('#no').value.trim(), e, $('#pw').value); if (s) return logged(s); st.stack[st.stack.length - 1][1] = ''; await draw(); $('#em').value = e; toast('Confirmez votre e-mail avec le lien reçu, puis connectez-vous.'); },
  async newpw() { await api.setPassword($('#np').value); toast('Mot de passe enregistré.'); setTab('trouver'); },
  async review(f) { const b = st.bookings.find(b => b.id === f.dataset.v); await api.review(st.session.user.id, b, +f.n.value, $('#co').value.trim(), st.space === 'coach'); toast('Merci pour votre avis.'); back(); },
  async slot() {
    const s = st.mySessions.find(s => s.id === $('#ss').value), rows = [];
    for (let i = 0; i < +$('#sr').value; i++) { const a = new Date($('#sd').value + 'T' + $('#sh').value + ':00'); a.setDate(a.getDate() + i * 7); if (a <= new Date()) throw new Error('Choisissez une date à venir.'); rows.push({ session_id: s.id, start_time: a.toISOString(), end_time: new Date(+a + s.duration_minutes * 6e4).toISOString(), is_booked: false }); }
    await api.addSlots(rows); toast(rows.length > 1 ? rows.length + ' créneaux ajoutés.' : 'Créneau ajouté.'); draw();
  }
};
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && !b.disabled) ACT[b.dataset.a](b.dataset.v, b); });
document.addEventListener('input', e => { if (e.target.id === 'q') { st.q = e.target.value; results(); } });
document.addEventListener('submit', async e => {
  const f = e.target; if (!f.dataset.f) return; e.preventDefault();
  const b = $('button:not([type=button])', f), m = $('.msg', f); b.disabled = true; if (m) m.textContent = '';
  try { await FORM[f.dataset.f](f); } catch (x) { console.error(x); if (m) m.textContent = human(x); else toast(human(x)); } finally { b.disabled = false; }
});

// ───────── démarrage ─────────
(async () => {
  if (NATIVE) {
    App.addListener('backButton', () => { if (!back()) App.exitApp(); });
    App.addListener('appUrlOpen', ({ url }) => { if (Capacitor.getPlatform() === 'ios' && /^fr\.onesport\.coach:/.test(url)) Stripe.handleURLCallback({ url }); });
  }
  let reset = false;
  if (!DEMO) {
    reset = /type=recovery/.test(location.hash);
    db.auth.onAuthStateChange((ev, s) => { if (ev === 'PASSWORD_RECOVERY') setTimeout(() => { st.session = s; st.stack = [['motdepasse']]; draw(); }); });
  }
  chrome('One Coach'); view.innerHTML = load;
  try { await useSession(await api.session()); } catch (e) { console.error(e); }
  if (reset && st.session) st.stack = [['motdepasse']]; else if (st.coach) { st.space = 'coach'; st.tab = 'seances'; }
  draw();
})();
