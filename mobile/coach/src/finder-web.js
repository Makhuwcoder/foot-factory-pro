// Version pour www.onesport.fr/academy/ : window.CoachFinder
import { createFinder } from './finder.js';
import { demo } from './demo.js';
window.CoachFinder = { create: createFinder, demo: () => demo.search() };
