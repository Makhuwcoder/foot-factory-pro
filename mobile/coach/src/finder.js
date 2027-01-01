// Recherche de coachs : carte, liste et filtres. Module commun à l'application et à www.onesport.fr/academy/
import L from 'leaflet';

const PARIS = [48.8566, 2.3522], RAYONS = [2, 5, 10, 20, 50], NOTES = [3, 4, 4.5];
export const TILES = 'https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&STYLE=normal&TILEMATRIXSET=PM&LAYER=GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2&FORMAT=image/png&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}';
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fold = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const svg = p => `<svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;
const IC = { ici: svg('<circle cx="12" cy="12" r="6"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/>'), filtre: svg('<path d="M4 7h16M7 12h10M10 17h4"/>'), carte: svg('<path d="m3 6 6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14"/>'), liste: svg('<path d="M4 6h16M4 12h16M4 18h16"/>'), lieu: svg('<path d="M12 21s7-6 7-11a7 7 0 0 0-14 0c0 5 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/>'), x: svg('<path d="m6 6 12 12M18 6 6 18"/>') };

export const minPrice = s => Math.min(...(s.pricing_tiers || []).map(t => t.price).filter(p => p > 0), s.price_per_person_cents || Infinity);
export function km(a, b) { const r = Math.PI / 180, x = Math.sin((b[0] - a[0]) * r / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin((b[1] - a[1]) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(x)); }

// Une ligne par coach, avec ses lieux, son prix le plus bas et son prochain créneau libre.
export function group(rows, slots) {
  const next = {}; (slots || []).forEach(s => { if (!next[s.session_id] || s.start_time < next[s.session_id]) next[s.session_id] = s.start_time; });
  const m = new Map();
  rows.forEach(r => { const c = r.academy_coaches; if (!c) return; if (!m.has(c.id)) m.set(c.id, { ...c, ses: [] }); m.get(c.id).ses.push({ ...r, next: next[r.id] || null, min: minPrice(r) }); });
  return [...m.values()].map(c => ({ ...c, discs: [...new Set([...(c.disciplines || []), ...c.ses.map(s => s.discipline)].filter(Boolean))] }));
}
// Un coach est gardé si au moins une de ses séances respecte tous les filtres à la fois.
export function filter(coaches, f, now = new Date()) {
  const end = f.dispo && new Date(now); if (end) { if (f.dispo === 'jour') end.setHours(23, 59, 59, 999); else end.setTime(+now + 7 * 864e5); }
  const q = fold(f.nom).trim(), out = [];
  coaches.forEach(c => {
    if (f.note && !(c.total_reviews && c.average_rating >= f.note)) return;
    if (q && !fold(c.display_name + ' ' + ((c.academy_academies || {}).academy_name || '')).includes(q)) return;
    if (f.disc && !c.discs.includes(f.disc)) return;
    const own = c.ses.some(s => s.discipline === f.disc);
    const ses = c.ses.map(s => ({ ...s, d: f.lieu && s.location_lat != null ? km(f.lieu.pos, [s.location_lat, s.location_lng]) : null })).filter(s =>
      (!f.disc || !own || s.discipline === f.disc) && (!f.prix || s.min <= f.prix) && (!f.lieu || !f.rayon || (s.d != null && s.d <= f.rayon)) && (!end || (s.next && new Date(s.next) <= end)));
    if (!ses.length) return;
    out.push({ ...c, ses, min: Math.min(...ses.map(s => s.min)), d: ses.reduce((a, s) => s.d != null && (a == null || s.d < a) ? s.d : a, null), next: ses.map(s => s.next).filter(Boolean).sort()[0] || null });
  });
  const by = { prix: (a, b) => a.min - b.min, note: (a, b) => (b.average_rating || 0) - (a.average_rating || 0) || b.total_reviews - a.total_reviews, dispo: (a, b) => (a.next || '9') < (b.next || '9') ? -1 : 1, distance: (a, b) => (a.d ?? 1e9) - (b.d ?? 1e9) };
  return out.sort((a, b) => by[f.tri || (f.lieu ? 'distance' : 'dispo')](a, b) || a.display_name.localeCompare(b.display_name));
}

/* opt : { load() → {rows, slots}, open(coach), t(texte), locale(), zero: élément affiché sans coach, onState(état), locate() (facultatif) } */
export function createFinder(root, opt) {
  const t = (s, v) => { let r = (opt.t || (x => x))(s); if (v != null) r = r.replace('%', v); return r; };
  const loc = () => (opt.locale ? opt.locale() : 'fr-FR');
  const f = Object.assign(opt.memory || {}, { ...{ disc: '', prix: 0, rayon: 0, note: 0, dispo: '', nom: '', tri: '', lieu: null, map: false, open: false }, ...(opt.memory || {}) });
  const mapEl = document.createElement('div'); mapEl.id = 'cfMap'; mapEl.setAttribute('role', 'region');
  let all = [], list = [], map, layer, zone, pins = {}, sel = null, timer, dead = false, busyQ = 0, fitted = false, seen = 0;
  const $ = s => root.querySelector(s);
  const eur = c => (c / 100).toLocaleString(loc(), { style: 'currency', currency: 'EUR', minimumFractionDigits: c % 100 ? 2 : 0 });
  const num = n => Number(n).toLocaleString(loc(), { maximumFractionDigits: 1 });
  const when = iso => { const d = new Date(iso), h = d.toLocaleTimeString(loc(), { hour: '2-digit', minute: '2-digit' }), a = new Date(); if (d.toDateString() === a.toDateString()) return t('Aujourd’hui') + ' ' + h; a.setDate(a.getDate() + 1); if (d.toDateString() === a.toDateString()) return t('Demain') + ' ' + h; return d.toLocaleDateString(loc(), { weekday: 'short', day: 'numeric', month: 'short' }) + ' ' + h; };
  const photo = c => /^https:\/\//.test(c.photo_url || '') ? `<img class="cf-ph" src="${esc(c.photo_url)}" alt="">` : `<span class="cf-ph" aria-hidden="true">${esc((c.display_name || '?').trim().split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase())}</span>`;
  const card = c => `<article class="cf-card" data-id="${esc(c.id)}"><button class="cf-main" data-cf="open" data-v="${esc(c.id)}">${photo(c)}<span class="cf-tx"><b>${esc(c.display_name)}</b><span class="cf-di">${esc(c.discs.map(d => t(d)).join(', '))}</span><span class="cf-pl">${IC.lieu}${esc([...new Set(c.ses.map(s => s.location_label).filter(Boolean))].join(', '))}${c.d != null ? ' (' + num(c.d) + ' km)' : ''}</span><span class="cf-ra">${c.total_reviews ? `<i aria-hidden="true">★</i> ${num(c.average_rating)} (${c.total_reviews} ${t('avis')})` : t('Pas encore d’avis')}</span>${c.next ? `<span class="cf-ne">${esc(when(c.next))}</span>` : ''}</span><span class="cf-pr"><small>${t('dès')}</small>${eur(c.min)}</span></button></article>`;

  const maxP = () => Math.ceil(Math.max(...all.flatMap(c => c.ses.map(s => s.min)).filter(isFinite), 1000) / 500) * 5;
  const minP = () => Math.floor(Math.min(...all.flatMap(c => c.ses.map(s => s.min)).filter(isFinite), 1e6) / 500) * 5;
  const seg = (k, title, l, off) => `<fieldset ${off ? 'disabled' : ''}><legend>${title}</legend><div class="cf-seg">${l.map(([v, n]) => `<button type="button" data-cf="set" data-k="${k}" data-v="${v}" aria-pressed="${String(f[k]) === String(v)}">${n}</button>`).join('')}</div></fieldset>`;
  const count = () => (f.prix ? 1 : 0) + (f.note ? 1 : 0) + (f.dispo ? 1 : 0) + (f.nom ? 1 : 0) + (f.rayon && f.lieu ? 1 : 0);

  function shell() {
    const discs = [...new Set(all.flatMap(c => c.discs))].sort((a, b) => a.localeCompare(b));
    root.className = 'cf' + (f.map ? ' cf-m' : '') + (all.length ? '' : ' cf-0');
    root.innerHTML = `<div class="cf-top"><div class="cf-lo"><input type="search" id="cfPlace" role="combobox" aria-expanded="false" aria-controls="cfSug" aria-autocomplete="list" autocomplete="off" placeholder="${t('Ville, adresse ou arrondissement')}" aria-label="${t('Ville, adresse ou arrondissement')}" value="${esc(f.lieu ? f.lieu.nom : '')}"><button type="button" data-cf="ici" aria-label="${t('Autour de ma position')}">${IC.ici}</button><ul id="cfSug" role="listbox" hidden></ul></div>
      <button type="button" class="cf-b cf-fb" data-cf="panel" aria-expanded="${f.open}" aria-controls="cfPanel">${IC.filtre}<span>${t('Filtres')}</span><em hidden></em></button><button type="button" class="cf-b cf-vb" data-cf="view" aria-label="${t(f.map ? 'Voir la liste' : 'Voir la carte')}">${f.map ? IC.liste : IC.carte}</button></div>
      <p class="cf-msg" role="alert"></p>
      <div class="cf-ch" role="group" aria-label="${t('Disciplines')}">${['', ...discs].map(d => `<button type="button" data-cf="disc" data-v="${esc(d)}" aria-pressed="${f.disc === d}">${d ? esc(t(d)) : t('Toutes')}${d ? ` <small>${all.filter(c => c.discs.includes(d)).length}</small>` : ''}</button>`).join('')}</div>
      <div class="cf-pa" id="cfPanel" ${f.open ? '' : 'data-closed'}></div>
      <div class="cf-bar"><p aria-live="polite"></p><label>${t('Trier par')} <select id="cfSort">${[['', f.lieu ? t('Distance') : t('Disponibilité')], ...(f.lieu ? [['dispo', t('Disponibilité')]] : []), ['prix', t('Prix')], ['note', t('Note')]].map(([v, n]) => `<option value="${v}" ${f.tri === v ? 'selected' : ''}>${n}</option>`).join('')}</select></label></div>
      <div class="cf-bo"><div class="cf-li"></div><div class="cf-ma"><div class="cf-pick"></div></div></div>`;
    panel();
    const z = opt.zero; if (z) { if (!all.length) $('.cf-li').append(z); z.hidden = !!all.length; }
    // La carte est créée une seule fois puis replacée : la reconstruire pendant un zoom provoquerait une erreur.
    mapEl.setAttribute('aria-label', t('Carte des coachs')); $('.cf-ma').prepend(mapEl); if (map) return map.invalidateSize();
    map = L.map(mapEl, { scrollWheelZoom: false, zoomControl: true }).setView(PARIS, 11); map.attributionControl.setPrefix('');
    L.tileLayer(TILES, { attribution: '© IGN Géoplateforme', maxZoom: 19 }).addTo(map); layer = L.layerGroup().addTo(map); zone = L.layerGroup().addTo(map);
    new ResizeObserver(() => { if (map && root.isConnected) { map.invalidateSize(); if (!fitted) fit(); } }).observe(mapEl);
  }
  function panel() {
    const lo = minP(), hi = maxP(), p = f.prix ? f.prix / 100 : hi;
    $('.cf-pa').innerHTML = seg('rayon', t('Distance'), [[0, t('Toutes')], ...RAYONS.map(r => [r, r + ' km'])])
      + `<fieldset><legend>${t('Prix maximum par personne')} <output>${f.prix ? eur(f.prix) : t('Tous')}</output></legend><input type="range" id="cfPrice" aria-label="${t('Prix maximum par personne')}" min="${lo}" max="${hi}" step="5" value="${p}"></fieldset>`
      + seg('note', t('Note minimale'), [[0, t('Toutes')], ...NOTES.map(n => [n, num(n) + ' ★'])]) + seg('dispo', t('Disponibilité'), [['', t('Toutes')], ['jour', t('Aujourd’hui')], ['7j', t('7 jours')]])
      + `<fieldset><legend>${t('Nom du coach')}</legend><input type="search" id="cfName" aria-label="${t('Nom du coach')}" value="${esc(f.nom)}"></fieldset><div class="cf-pf"><button type="button" class="cf-lk" data-cf="clear">${t('Tout effacer')}</button><button type="button" class="cf-go" data-cf="panel"></button></div>`;
    paintRange();
  }
  function paintRange() { const r = $('#cfPrice'); if (r) r.style.setProperty('--p', ((r.value - r.min) / (r.max - r.min || 1) * 100) + '%'); }
  function fit() {
    const box = $('#cfMap'); if (!map || !box || !box.offsetWidth) { fitted = false; return; } fitted = true;
    if (f.lieu && f.rayon) return map.fitBounds(L.latLng(f.lieu.pos).toBounds(f.rayon * 2000), { padding: [10, 10] });
    const pts = list.flatMap(c => c.ses.filter(s => s.location_lat != null).map(s => [s.location_lat, s.location_lng])); if (f.lieu) pts.push(f.lieu.pos);
    if (pts.length) map.fitBounds(pts, { padding: [54, 54], maxZoom: 14 }); else map.setView(PARIS, 11);
  }
  function draw(refit = true) {
    if (!all.length) return fit();
    list = filter(all, f); const n = list.length, k = count();
    $('.cf-fb em').textContent = k; $('.cf-fb em').hidden = !k;
    const nb = n === 1 ? t('1 coach') : t('% coachs', n); $('.cf-bar p').textContent = nb; $('.cf-go').textContent = t('Voir les résultats') + ' (' + n + ')';
    $('.cf-li').innerHTML = n ? list.map(card).join('') : `<div class="cf-no"><b>${t('Aucun coach ne correspond')}</b><p>${t('Élargissez la distance ou le prix, ou effacez les filtres.')}</p><button type="button" class="cf-lk" data-cf="clear">${t('Tout effacer')}</button></div>`;
    layer.clearLayers(); zone.clearLayers(); pins = {};
    if (f.lieu) { if (f.rayon) L.circle(f.lieu.pos, { radius: f.rayon * 1000, color: '#0B1929', weight: 1.5, fillColor: '#2E86F0', fillOpacity: .08, interactive: false }).addTo(zone); L.marker(f.lieu.pos, { icon: L.divIcon({ className: 'cf-me', iconSize: [18, 18] }), interactive: false, keyboard: false }).addTo(zone); }
    const used = {};
    list.forEach(c => { const by = {}; c.ses.forEach(s => { if (s.location_lat == null) return; const p = s.location_lat.toFixed(4) + ',' + s.location_lng.toFixed(4); if (!by[p] || s.min < by[p].min) by[p] = s; });
      Object.entries(by).forEach(([p, s]) => { const i = used[p] = (used[p] || 0) + 1, a = i * 2.4, o = i > 1 ? .0009 * Math.sqrt(i) : 0; // deux coachs au même endroit restent cliquables
        const m = L.marker([s.location_lat + o * Math.sin(a), s.location_lng + o * Math.cos(a) * 1.5], { title: c.display_name + ', ' + eur(s.min), alt: c.display_name + ', ' + eur(s.min), riseOnHover: true, icon: L.divIcon({ className: 'cf-pin', html: `<span>${eur(s.min)}</span>`, iconSize: [0, 0] }) }).addTo(layer).on('click', () => pick(c.id, true));
        m.on('keypress', e => { if (e.originalEvent.key === 'Enter') pick(c.id, true); }); (pins[c.id] = pins[c.id] || []).push(m); }); });
    if (sel && !list.some(c => c.id === sel)) sel = null; pick(sel, false, true); if (refit) fit();
  }
  function pick(id, scroll, quiet) {
    sel = id; const c = list.find(c => c.id === id), box = $('.cf-pick'); if (!box) return;
    Object.entries(pins).forEach(([k, ms]) => ms.forEach(m => { const e = m.getElement(); if (e) e.classList.toggle('on', k === id); m.setZIndexOffset(k === id ? 1000 : 0); }));
    root.querySelectorAll('.cf-li .cf-card').forEach(e => e.classList.toggle('on', e.dataset.id === id));
    box.innerHTML = c ? card(c).replace('</article>', `<button type="button" class="cf-cl" data-cf="unpick" aria-label="${t('Fermer')}">${IC.x}</button><button type="button" class="cf-go" data-cf="open" data-v="${esc(id)}">${t('Voir le profil et réserver')}</button></article>`) : '';
    if (c && !quiet && scroll && root.clientWidth < 860 && pins[id]) { const p = map.project(pins[id][0].getLatLng()); p.y += mapEl.clientHeight / 4; map.panTo(map.unproject(p)); } // le point reste visible au-dessus de la fiche
    if (c && !quiet) { const e = [...root.querySelectorAll('.cf-li .cf-card')].find(e => e.dataset.id === id), li = $('.cf-li'); if (scroll && e && li.scrollHeight > li.clientHeight) li.scrollTo({ top: e.offsetTop - li.offsetTop - 8, behavior: 'smooth' }); }
  }
  const msg = s => { const m = $('.cf-msg'); if (m) m.textContent = s; };
  function setPlace(p) { f.lieu = p; if (p && !f.rayon) f.rayon = 10; if (!p) f.rayon = 0; msg(''); const s = f.open; shell(); f.open = s; draw(); }
  async function suggest(q) {
    const me = ++busyQ, ul = $('#cfSug'); if (q.trim().length < 3) { ul.hidden = true; $('#cfPlace').setAttribute('aria-expanded', 'false'); return; }
    try {
      const r = await fetch('https://data.geopf.fr/geocodage/search?index=address&autocomplete=1&limit=5&lat=48.8566&lon=2.3522&q=' + encodeURIComponent(q.trim())), j = await r.json(); if (me !== busyQ || !$('#cfSug')) return;
      sug = (j.features || []).map(x => ({ nom: x.properties.label.replace(' Arrondissement', ''), pos: [x.geometry.coordinates[1], x.geometry.coordinates[0]] }));
      ul.innerHTML = sug.map((s, i) => `<li role="option" id="cfS${i}" aria-selected="false" data-cf="sug" data-v="${i}">${esc(s.nom)}</li>`).join('') || `<li class="no">${t('Aucune adresse trouvée')}</li>`; ul.hidden = false; act = -1; $('#cfPlace').setAttribute('aria-expanded', 'true');
    } catch (e) { msg(t('La recherche d’adresse ne répond pas. Réessayez dans un instant.')); }
  }
  let sug = [], act = -1, deb;
  const here = opt.locate || (() => new Promise((r, j) => navigator.geolocation ? navigator.geolocation.getCurrentPosition(p => r([p.coords.latitude, p.coords.longitude]), j, { timeout: 12000, maximumAge: 3e5 }) : j()));
  const DO = {
    open: v => opt.open(list.find(c => c.id === v) || all.find(c => c.id === v)), unpick: () => pick(null),
    view() { f.map = !f.map; root.classList.toggle('cf-m', f.map); const b = $('.cf-vb'); b.innerHTML = f.map ? IC.liste : IC.carte; b.setAttribute('aria-label', t(f.map ? 'Voir la liste' : 'Voir la carte')); if (f.map) { map.invalidateSize(); fit(); } },
    panel() { f.open = !f.open; $('.cf-pa').toggleAttribute('data-closed', !f.open); $('.cf-fb').setAttribute('aria-expanded', f.open); if (!f.open) $('.cf-top').scrollIntoView({ block: 'nearest' }); },
    disc(v) { f.disc = v; root.querySelectorAll('.cf-ch button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === v)); draw(); },
    set(v, b) { const k = b.dataset.k; if (k === 'rayon' && +v && !f.lieu) { msg(t('Indiquez un lieu pour filtrer par distance.')); $('#cfPlace').focus(); return; } f[k] = k === 'dispo' ? v : +v; root.querySelectorAll(`[data-k=${k}]`).forEach(x => x.setAttribute('aria-pressed', x === b)); draw(); },
    clear() { Object.assign(f, { disc: '', prix: 0, rayon: 0, note: 0, dispo: '', nom: '', lieu: null, tri: '' }); shell(); draw(); },
    sug: v => setPlace(sug[+v]),
    async ici(v, b) { b.disabled = true; msg(''); try { const pos = await here(); setPlace({ nom: t('Ma position'), pos }); } catch (e) { b.disabled = false; msg(t('Position indisponible. Indiquez une ville ou une adresse.')); } }
  };
  root.addEventListener('click', e => { const b = e.target.closest('[data-cf]'); if (b && root.contains(b) && !b.disabled) DO[b.dataset.cf](b.dataset.v, b); else if (!e.target.closest('.cf-lo') && $('#cfSug')) $('#cfSug').hidden = true; });
  root.addEventListener('input', e => {
    if (e.target.id === 'cfPlace') { clearTimeout(deb); if (!e.target.value.trim()) { $('#cfSug').hidden = true; if (f.lieu) { setPlace(null); $('#cfPlace').focus(); } return; } deb = setTimeout(suggest, 250, e.target.value); }
    if (e.target.id === 'cfPrice') { f.prix = +e.target.value >= +e.target.max ? 0 : +e.target.value * 100; $('.cf-pa output').textContent = f.prix ? eur(f.prix) : t('Tous'); paintRange(); draw(); }
    if (e.target.id === 'cfName') { f.nom = e.target.value; draw(); }
  });
  root.addEventListener('change', e => { if (e.target.id === 'cfSort') { f.tri = e.target.value; draw(false); } });
  root.addEventListener('keydown', e => {
    if (e.target.id !== 'cfPlace') return; const li = [...root.querySelectorAll('#cfSug [role=option]')], ul = $('#cfSug');
    if (e.key === 'Escape') ul.hidden = true;
    else if (/Arrow(Down|Up)/.test(e.key) && li.length) { e.preventDefault(); act = (act + (e.key === 'ArrowDown' ? 1 : -1) + li.length) % li.length; li.forEach((x, i) => x.setAttribute('aria-selected', i === act)); e.target.setAttribute('aria-activedescendant', 'cfS' + act); }
    else if (e.key === 'Enter') { e.preventDefault(); if (!ul.hidden && li.length) setPlace(sug[Math.max(act, 0)]); else suggest(e.target.value); }
  });
  root.addEventListener('mouseover', e => { const c = e.target.closest('.cf-li .cf-card'); root.querySelectorAll('.cf-pin.hov').forEach(x => x.classList.remove('hov')); if (c) (pins[c.dataset.id] || []).forEach(m => m.getElement() && m.getElement().classList.add('hov')); });

  const sig = r => JSON.stringify([r.rows.map(x => [x.id, x.price_per_person_cents, x.location_label]), (r.slots || []).map(s => s.id)]);
  let last = '';
  async function refresh(first) {
    seen = Date.now();
    try { const r = await opt.load(); if (dead) return; const s = sig(r); if (!first && s === last) return; const had = all.length; last = s; all = group(r.rows, r.slots); if (first || !had !== !all.length) { shell(); draw(); } else draw(false); opt.onState && opt.onState(all.length ? 'ok' : 'vide'); }
    catch (e) { if (dead) return; console.warn(e); if (first) { all = []; shell(); draw(); opt.onState && opt.onState('erreur'); } }
  }
  // Créneaux tenus à jour tant que la page est visible : un créneau pris ailleurs disparaît en moins d'une minute.
  const vis = () => { if (!document.hidden && Date.now() - seen > 3e4) refresh(); }; document.addEventListener('visibilitychange', vis);
  timer = setInterval(() => { if (!root.isConnected) return api.destroy(); if (!document.hidden) refresh(); }, 6e4);
  const api = { ready: refresh(true), refresh, relabel() { shell(); draw(); }, destroy() { dead = true; clearInterval(timer); document.removeEventListener('visibilitychange', vis); if (map) { map.remove(); map = null; } } };
  return api;
}
