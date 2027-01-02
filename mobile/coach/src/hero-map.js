// Carte ronde (le ballon, la longue-vue) à droite du titre : coachs, postes et clubs affiliés.
import L from 'leaflet';
import { esc, fond, france, monde, grappes, OPTIONS } from './carte.js';
/* opt : { titre(), resume(n), vide(), action(n), agir(n), groupe(n), points, monde() } ; poser([{ lat, lng, label, nom, info, lien, ouvrir }]) */
export function heroMap(el, opt) {
  el.classList.add('hm', 'os-carte'); el.innerHTML = '<div class="hm-c" role="region"></div>' + (opt.monde ? '<button type="button" class="hm-v"></button>' : '') + '<div class="hm-k"></div>';
  const box = el.firstChild, k = el.lastChild, v = el.querySelector('.hm-v');
  const map = L.map(box, { ...OPTIONS, dragging: !L.Browser.mobile }).setView([46.6, 2.4], 5); fond(map);
  el.append(map.zoomControl.getContainer(), map.attributionControl.getContainer()); // hors du disque, sinon ils seraient coupés
  // Marges pour rester dans le disque : p = part du diamètre laissée libre au bord.
  const marges = (p, bas = p) => { const w = box.offsetWidth, h = box.offsetHeight, d = Math.min(w, h), x = (w - d) / 2 + p * d, y = (h - d) / 2; return { paddingTopLeft: [x, y + p * d], paddingBottomRight: [x, y + bas * d] }; };
  let pts = [], total = 0, sel = -1, sig = '', large = 0, loin = false;
  const g = grappes(map, { groupe: opt.groupe || opt.resume, points: opt.points, marges: () => marges(.17, .27), choisir(i) { sel = i; g.choisir(i); carte(); } });
  const vue = () => loin ? monde(map, marges(.02, .12)) : france(map, marges(.1, .2));
  function carte() {
    const p = pts[sel]; box.setAttribute('aria-label', opt.titre()); if (v) v.textContent = opt.monde(loin);
    k.innerHTML = p ? `<div><b>${esc(p.nom)}</b><span>${esc(p.info)}</span></div>${p.lien ? `<button class="btn btn-p btn-sm">${esc(p.lien)}</button>` : ''}` : `<div><b>${esc(pts.length ? opt.resume(total) : opt.vide())}</b></div><button class="btn btn-p btn-sm">${esc(opt.action(pts.length))}</button>`;
    const b = k.querySelector('button'); if (b) b.onclick = () => p ? p.ouvrir() : opt.agir(pts.length);
  }
  if (v) v.onclick = () => { loin = !loin; vue(); carte(); };
  new ResizeObserver(() => { map.invalidateSize({ animate: false }); if (box.offsetWidth !== large) { large = box.offsetWidth; if (large) vue(); } }).observe(box); carte();
  return { relabel: carte, poser(l, n = l.length) {
    total = n; const s = JSON.stringify(l); if (s !== sig) { sig = s; pts = l; sel = -1; g.choisir(null); g.poser(l.map((p, i) => ({ id: i, lat: p.lat, lng: p.lng, label: p.label, nom: p.nom, qui: p.qui }))); } carte();
  } };
}
