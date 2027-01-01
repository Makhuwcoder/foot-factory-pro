// Version pour www.onesport.fr : window.CoachFinder (et window.L, utilisé par la page Stages et recrutement)
import L from 'leaflet';
import { createFinder, group, TILES } from './finder.js';
import { heroMap } from './hero-map.js';
import { demo } from './demo.js';
window.L = L;
window.CoachFinder = { create: createFinder, group, heroMap, tiles: TILES, demo: () => demo.search() };
