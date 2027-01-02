// Version pour www.onesport.fr : window.CoachFinder (et window.L, utilisé par la page Stages et recrutement)
import L from 'leaflet';
import { createFinder, group, TILES } from './finder.js';
import { heroMap } from './hero-map.js';
import { worldMap, TILES_MONDE } from './world-map.js';
import { demo } from './demo.js';
window.L = L;
window.CoachFinder = { create: createFinder, group, heroMap, worldMap, tiles: TILES, tilesMonde: TILES_MONDE, demo: () => demo.search() };
