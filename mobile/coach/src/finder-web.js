// Version pour www.onesport.fr : window.CoachFinder (et window.L, utilisé par les pages Stages et recrutement et Placer mon club)
import L from 'leaflet';
import { createFinder, group } from './finder.js';
import { heroMap } from './hero-map.js';
import { fond, france, OPTIONS } from './carte.js';
import { demo } from './demo.js';
window.L = L;
window.CoachFinder = { create: createFinder, group, heroMap, demo: () => demo.search() };
window.OSCarte = { creer(el) { const m = L.map(el, OPTIONS).setView([46.6, 2.4], 5); fond(m); france(m); return m; } };
