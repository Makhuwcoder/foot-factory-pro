// Base commune à toutes les cartes One Sport : fond bleu nuit, vue d'ouverture sur la France, regroupement des repères proches.
import L from 'leaflet';
export const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const FRANCE = [[41.9, -4.9], [51.1, 8.4]], MONDE = [[-52, -135], [71, 160]];
const C = { eau: '#10283F', ombre: '#0B1929', terre: '#1C4066', bati: '#234A74', vert: '#1C4A63', rue: '#2D5680', route: '#3D6FA3', auto: '#4A8AD4', front: '#5F7FA3', texte: '#C9D8E8', ville: '#FFFFFF' };
const ici = typeof document !== 'undefined' && document.currentScript ? document.currentScript.src : '';
const langue = () => { const l = document.documentElement.lang || 'fr'; return l === 'ar' ? 'fr' : l; }; // l'arabe demanderait un module de plus

function style() {
  const S = { source: 'osm' }, nom = ['coalesce', ['get', 'name:' + langue()], ['get', 'name:latin'], ['get', 'name']], z = (...s) => ['interpolate', ['exponential', 1.4], ['zoom'], ...s];
  const ligne = (id, sl, filter, color, width, x = {}) => ({ id, type: 'line', ...S, 'source-layer': sl, filter, minzoom: x.min || 0, layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': color, 'line-width': width, ...x.p } });
  const surf = (id, sl, filter, color, x = {}) => ({ id, type: 'fill', ...S, 'source-layer': sl, minzoom: x.min || 0, ...(filter ? { filter } : {}), paint: { 'fill-color': color, ...x.p } });
  const mot = (id, sl, filter, size, color, x = {}) => ({ id, type: 'symbol', ...S, 'source-layer': sl, filter, minzoom: x.min || 0, maxzoom: x.max || 24, layout: { 'text-field': nom, 'text-font': [x.gras ? 'Noto Sans Bold' : 'Noto Sans Regular'], 'text-size': size, 'text-max-width': 8, 'text-padding': 6, ...x.l }, paint: { 'text-color': color, 'text-halo-color': C.ombre, 'text-halo-width': 1.3, 'text-halo-blur': .5 } });
  const cl = (...v) => ['match', ['get', 'class'], v, true, false];
  return { version: 8, glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf', sources: { osm: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' } }, layers: [
    { id: 'terre', type: 'background', paint: { 'background-color': C.terre } },
    surf('vert', 'landcover', cl('wood', 'grass'), C.vert, { min: 7, p: { 'fill-opacity': .7 } }), surf('parc', 'park', null, C.vert, { min: 9, p: { 'fill-opacity': .6 } }),
    surf('eau', 'water', ['!=', ['get', 'brunnel'], 'tunnel'], C.eau), ligne('riviere', 'waterway', ['!=', ['get', 'brunnel'], 'tunnel'], C.eau, z(7, .6, 14, 3), { min: 7 }),
    surf('bati', 'building', null, C.bati, { min: 13 }),
    ligne('rue', 'transportation', cl('minor', 'service'), C.rue, z(12, .5, 16, 6, 18, 14), { min: 12 }),
    ligne('route', 'transportation', cl('primary', 'secondary', 'tertiary', 'trunk'), C.route, z(7, .4, 11, 1.2, 16, 9, 18, 20), { min: 7 }),
    ligne('auto', 'transportation', cl('motorway'), C.auto, z(5, .5, 9, 1.5, 16, 10), { min: 5, p: { 'line-opacity': .75 } }),
    ligne('region', 'boundary', ['all', ['==', ['get', 'admin_level'], 4], ['!=', ['get', 'maritime'], 1]], C.front, .7, { min: 4, p: { 'line-opacity': .45, 'line-dasharray': [2, 3] } }),
    ligne('pays', 'boundary', ['all', ['==', ['get', 'admin_level'], 2], ['!=', ['get', 'maritime'], 1], ['!', ['has', 'claimed_by']]], C.front, z(1, .6, 8, 1.6)),
    mot('m-rue', 'transportation_name', ['!=', ['get', 'class'], 'motorway'], 12, '#9DB4CC', { min: 14, l: { 'symbol-placement': 'line' } }),
    mot('m-quartier', 'place', cl('suburb', 'quarter', 'neighbourhood'), 12, '#9DB4CC', { min: 12 }),
    mot('m-village', 'place', cl('town', 'village'), z(8, 11.5, 14, 15), C.texte, { min: 8, l: { 'symbol-sort-key': ['get', 'rank'] } }),
    mot('m-ville', 'place', cl('city'), z(4, 12, 12, 19), C.ville, { min: 4, gras: 1, l: { 'symbol-sort-key': ['get', 'rank'] } }),
    mot('m-pays', 'place', cl('country'), z(1, 11, 6, 17), '#A9C0D8', { max: 7, gras: 1, l: { 'symbol-sort-key': ['get', 'rank'] } })
  ] };
}
let moteur;
function charger() { // le moteur (lourd) n'est téléchargé que lorsqu'une carte approche de l'écran
  return moteur || (moteur = new Promise((ok, ko) => { window.__osL = L; const s = document.createElement('script'); s.src = ici ? ici.replace(/[^/]*?(\?.*)?$/, 'carte-fond.js$1') : 'carte-fond.js'; s.onload = ok; s.onerror = ko; document.head.append(s); }));
}
export function fond(map) {
  const el = map.getContainer(); el.classList.add('os-carte'); map.attributionControl.setPrefix('');
  const secours = () => { el.classList.add('os-secours'); L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(map); };
  const poser = () => charger().then(() => {
    if (!document.createElement('canvas').getContext('webgl2')) throw 0;
    const g = L.maplibreGL({ style: style(), attributionControl: false }).addTo(map); map.attributionControl.addAttribution('<a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> © <a href="https://www.openmaptiles.org/" target="_blank" rel="noopener">OpenMapTiles</a> <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>');
    const m = g.getMaplibreMap(); let pret = false, panne = false; m.once('load', () => { pret = true; });
    m.on('error', e => { if (pret || panne || e.sourceId !== 'osm') return; panne = true; setTimeout(() => { g.remove(); secours(); }); }); // service de cartes injoignable
    let l = langue(); document.addEventListener('os:lang', () => { if (!panne && l !== langue()) { l = langue(); m.setStyle(style()); } });
  }).catch(secours);
  const o = new IntersectionObserver(e => { if (e.some(x => x.isIntersecting)) { o.disconnect(); poser(); } }, { rootMargin: '300px' }); o.observe(el);
}
export const OPTIONS = { scrollWheelZoom: false, zoomSnap: .25, minZoom: .5, maxZoom: 18, worldCopyJump: true };
export const france = (map, marges = { paddingTopLeft: [8, 8], paddingBottomRight: [8, 8] }) => map.fitBounds(FRANCE, { ...marges, animate: false });
export const monde = (map, marges) => map.fitBounds(MONDE, { ...marges, animate: false });

/* Repères : poser([{ id, lat, lng, label, nom }]) ; ceux qui se chevauchent à l'écran deviennent un nombre, un appui dessus rapproche la carte.
   opt : { groupe(n), choisir(id), bas, marges(), points } (points : simple rond tant que la carte est vue de loin) */
export function grappes(map, opt) {
  const layer = L.layerGroup().addTo(map); let pts = [], sel = null, vu = null, ms = [];
  const marquer = () => ms.forEach(({ m, ids }) => { const e = m.getElement(), on = ids.includes(sel); if (e) { e.classList.toggle('on', on); e.classList.toggle('hov', ids.includes(vu)); } m.setZIndexOffset(on ? 1000 : 0); });
  function dessiner() {
    layer.clearLayers(); ms = []; const z = map.getZoom(), rond = opt.points && z < 7, gs = [];
    pts.forEach(p => { const q = map.project([p.lat, p.lng], z), w = rond ? 20 : p.label.length * 8.4 + 28, g = gs.find(g => Math.abs(g.q.x - q.x) < (g.w + w) / 2 && Math.abs(g.q.y - q.y) < 36); if (g) { g.l.push(p); g.w = Math.max(g.w, 44); } else gs.push({ q, w, l: [p] }); });
    gs.forEach(({ l }) => {
      const ids = [...new Set(l.map(p => p.id))], nb = new Set(l.map(p => p.qui ?? p.id)).size, p = l[0], un = l.length === 1, b = L.latLngBounds(l.map(p => [p.lat, p.lng])), nom = un ? p.nom : opt.groupe(nb);
      const agir = () => { if (un) opt.choisir(p.id); else if (ids.length > 1 && z < 16 && !b.getSouthWest().equals(b.getNorthEast(), 1e-5)) map.fitBounds(b, { ...(opt.marges ? opt.marges() : { paddingTopLeft: [56, 60], paddingBottomRight: [56, 30 + (opt.bas || 0)] }), maxZoom: 16 }); else opt.choisir(ids[(ids.indexOf(sel) + 1) % ids.length]); };
      const m = L.marker(un ? [p.lat, p.lng] : b.getCenter(), { title: nom, alt: nom, riseOnHover: true, icon: L.divIcon({ className: 'cf-pin', html: !un ? `<em>${nb}</em>` : rond ? '<i></i>' : `<span>${esc(p.label)}</span>`, iconSize: [0, 0] }) }).addTo(layer).on('click', agir).on('keypress', e => { if (e.originalEvent.key === 'Enter') agir(); }); ms.push({ m, ids });
    }); marquer();
  }
  map.on('zoomend', dessiner);
  return { poser(l) { pts = l; dessiner(); }, choisir(id) { sel = id; marquer(); }, survoler(id) { vu = id; marquer(); } };
}
