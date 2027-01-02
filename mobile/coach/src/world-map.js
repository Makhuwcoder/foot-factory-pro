// Carte du monde des clubs affiliés (page Clubs). Vue large : contour des terres ; vue rapprochée : OpenStreetMap.
import L from 'leaflet';
export const TILES_MONDE = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const MONDE = [[-54, -140], [72, 165]], PRES = 5;
/* opt : { titre(), resume(n), vide(), action(n), agir(n), groupe(n) } ; poser([{ lat, lng, nom, info, lien, ouvrir }]) */
export function worldMap(el, opt) {
  el.classList.add('hm', 'hm-w'); el.innerHTML = '<div class="hm-c" role="region"></div><div class="hm-k"></div>';
  const box = el.firstChild, k = el.lastChild;
  const map = L.map(box, { scrollWheelZoom: false, dragging: !L.Browser.mobile, zoomControl: true, zoomSnap: .1, minZoom: 0, maxZoom: 17, worldCopyJump: true }).setView([25, 12], 1); map.attributionControl.setPrefix('');
  const fond = L.tileLayer(TILES_MONDE, { attribution: '© OpenStreetMap contributors', minZoom: PRES });
  const points = L.layerGroup().addTo(map); let terres, pts = [], sel = -1, sig = '', large = 0;
  fetch('/monde.json').then(r => r.json()).then(g => { terres = L.geoJSON(g, { interactive: false, style: { color: '#B9C6D3', weight: .7, fillColor: '#fff', fillOpacity: 1 } }); couches(); }).catch(() => {});
  const mettre = (c, oui) => { if (c && map.hasLayer(c) !== oui) oui ? c.addTo(map) : c.remove(); };
  function couches() { const pres = map.getZoom() >= PRES; mettre(fond, pres); mettre(terres, !pres); }
  function monde() { map.options.zoomSnap = .1; map.fitBounds(MONDE, { paddingTopLeft: [8, 8], paddingBottomRight: [8, 84], animate: false }); map.options.zoomSnap = 1; }
  function carte() {
    const p = pts[sel]; box.setAttribute('aria-label', opt.titre());
    k.innerHTML = p ? `<div><b>${esc(p.nom)}</b><span>${esc(p.info)}</span></div>${p.lien ? `<button class="btn btn-p btn-sm">${esc(p.lien)}</button>` : ''}` : `<div><b>${esc(pts.length ? opt.resume(pts.length) : opt.vide())}</b></div><button class="btn btn-p btn-sm">${esc(opt.action(pts.length))}</button>`;
    const b = k.querySelector('button'); if (b) b.onclick = () => p ? p.ouvrir() : opt.agir(pts.length);
  }
  // Les clubs trop proches à l'écran sont réunis sous un nombre ; un appui dessus rapproche la carte.
  function dessiner() {
    points.clearLayers(); const z = map.getZoom(), noms = z >= 7, gs = [];
    pts.forEach((p, i) => { const q = map.project([p.lat, p.lng], z), g = gs.find(g => Math.abs(g.q.x - q.x) < (noms ? 110 : 44) && Math.abs(g.q.y - q.y) < 38); g ? g.l.push(i) : gs.push({ q, l: [i] }); });
    gs.forEach(g => {
      const seul = g.l.length === 1, p = pts[g.l[0]], b = L.latLngBounds(g.l.map(i => [pts[i].lat, pts[i].lng])), nom = seul ? p.nom : opt.groupe(g.l.length);
      const html = seul ? (noms ? `<span>${esc(p.nom.length > 20 ? p.nom.slice(0, 19) + '…' : p.nom)}</span>` : '<i></i>') : `<em>${g.l.length}</em>`;
      const agir = () => { if (!seul && z < 15 && !b.getSouthWest().equals(b.getNorthEast(), 1e-4)) { sel = -1; carte(); map.fitBounds(b, { paddingTopLeft: [60, 60], paddingBottomRight: [60, 110], maxZoom: 13 }); } else { sel = g.l[(g.l.indexOf(sel) + 1) % g.l.length]; carte(); dessiner(); } };
      L.marker(seul ? [p.lat, p.lng] : b.getCenter(), { title: nom, alt: nom, riseOnHover: true, zIndexOffset: g.l.includes(sel) ? 1000 : 0, icon: L.divIcon({ className: 'cf-pin' + (g.l.includes(sel) ? ' on' : ''), html, iconSize: [0, 0] }) }).addTo(points).on('click', agir).on('keypress', e => { if (e.originalEvent.key === 'Enter') agir(); });
    });
  }
  map.on('zoomend', () => { couches(); dessiner(); });
  new ResizeObserver(() => { map.invalidateSize({ animate: false }); if (box.offsetWidth !== large) { large = box.offsetWidth; monde(); } }).observe(box); carte();
  return { relabel() { carte(); dessiner(); }, poser(l) { const s = JSON.stringify(l); if (s !== sig) { sig = s; pts = l; sel = -1; } carte(); dessiner(); } };
}
