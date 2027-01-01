// Petite carte à droite du titre, sur les pages Coaching privé et Stages et recrutement du site.
import L from 'leaflet';
import { TILES } from './finder.js';
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/* opt : { titre(), resume(n), vide(), action(n), agir(n) } ; poser([{ lat, lng, label, nom, info, lien, ouvrir }]) */
export function heroMap(el, opt) {
  el.classList.add('hm'); el.innerHTML = '<div class="hm-c" role="region"></div><div class="hm-k"></div>';
  const box = el.firstChild, k = el.lastChild;
  const map = L.map(box, { scrollWheelZoom: false, dragging: !L.Browser.mobile, zoomControl: !L.Browser.mobile }).setView([48.8566, 2.3522], 11); map.attributionControl.setPrefix('');
  L.tileLayer(TILES, { attribution: '© IGN Géoplateforme', maxZoom: 19 }).addTo(map);
  const layer = L.layerGroup().addTo(map); let pts = [], total = 0, sel = -1, sig = '';
  const fit = () => { if (pts.length && box.offsetWidth) map.fitBounds(pts.map(p => [p.lat, p.lng]), { paddingTopLeft: [44, 54], paddingBottomRight: [44, 110], maxZoom: 13, animate: false }); };
  function carte() {
    const p = pts[sel]; box.setAttribute('aria-label', opt.titre());
    k.innerHTML = p ? `<div><b>${esc(p.nom)}</b><span>${esc(p.info)}</span></div><button class="btn btn-p btn-sm">${esc(p.lien)}</button>` : `<div><b>${esc(pts.length ? opt.resume(total) : opt.vide())}</b></div><button class="btn btn-p btn-sm">${esc(opt.action(pts.length))}</button>`;
    k.querySelector('button').onclick = () => p ? p.ouvrir() : opt.agir(pts.length);
  }
  function choisir(i) { sel = i; layer.eachLayer(m => { const e = m.getElement(); if (e) e.classList.toggle('on', m._i === i); m.setZIndexOffset(m._i === i ? 1000 : 0); }); carte(); }
  new ResizeObserver(() => { map.invalidateSize({ animate: false }); fit(); }).observe(box); carte();
  return { relabel: carte, poser(l, n = l.length) {
    total = n;
    const s = JSON.stringify(l); if (s === sig) return; sig = s; pts = l; sel = -1; layer.clearLayers();
    l.forEach((p, i) => { const m = L.marker([p.lat, p.lng], { title: p.nom, alt: p.nom + ', ' + p.label, riseOnHover: true, icon: L.divIcon({ className: 'cf-pin', html: `<span>${esc(p.label)}</span>`, iconSize: [0, 0] }) }); m._i = i; m.addTo(layer).on('click', () => choisir(i)).on('keypress', e => { if (e.originalEvent.key === 'Enter') choisir(i); }); });
    fit(); carte();
  } };
}
