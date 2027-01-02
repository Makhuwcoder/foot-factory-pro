// Assemble src/ dans www/ (application) et dans ../../coach-app/ (même version, testable dans un navigateur).
import { build } from 'esbuild';
import { cpSync, mkdirSync, rmSync, copyFileSync } from 'node:fs';
rmSync('www', { recursive: true, force: true });
mkdirSync('www/fonts', { recursive: true });
await build({ entryPoints: ['src/app.js'], bundle: true, minify: true, format: 'iife', target: ['es2020', 'safari15'], outfile: 'www/app.js', legalComments: 'none', loader: { '.png': 'dataurl' } });
await build({ entryPoints: ['src/app.css'], bundle: true, minify: true, outfile: 'www/app.css', external: ['fonts/*'], loader: { '.png': 'dataurl' } });
// Recherche de coachs de www.onesport.fr/academy/ (même module que l'application).
await build({ entryPoints: ['src/finder-web.js'], bundle: true, minify: true, format: 'iife', target: ['es2020', 'safari15'], outfile: '../../academy/coach-finder.js', legalComments: 'none' });
await build({ stdin: { contents: "@import 'leaflet/dist/leaflet.css';@import './src/finder.css';", loader: 'css', resolveDir: '.' }, bundle: true, minify: true, outfile: '../../academy/coach-finder.css', loader: { '.png': 'dataurl' } });
// Moteur de carte : fichier séparé, chargé seulement quand une carte est visible. « esnext » car son code est recopié tel quel dans un worker.
const leafletDeLaPage = { name: 'leaflet', setup(b) { b.onResolve({ filter: /^leaflet$/ }, () => ({ path: 'leaflet', namespace: 'page' })); b.onLoad({ filter: /.*/, namespace: 'page' }, () => ({ contents: 'module.exports = window.__osL' })); } };
await build({ entryPoints: ['src/carte-fond.js'], bundle: true, minify: true, format: 'iife', target: 'esnext', plugins: [leafletDeLaPage], outfile: '../../academy/carte-fond.js', legalComments: 'none' });
copyFileSync('../../academy/carte-fond.js', 'www/carte-fond.js');
copyFileSync('src/index.html', 'www/index.html');
copyFileSync('../../fonts/archivo-latin.woff2', 'www/fonts/archivo-latin.woff2');
copyFileSync('../../logo-one-sport-header-white-s.webp', 'www/logo.webp');
copyFileSync('../../favicon.png', 'www/favicon.png');
rmSync('../../coach-app', { recursive: true, force: true });
cpSync('www', '../../coach-app', { recursive: true });
